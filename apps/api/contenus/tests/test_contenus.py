"""Lot 7 : réglages et textes du site, API publique, admin, page « À compléter », rafraîchissement du site."""

import io
import json
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from PIL import Image

from contenus import a_completer, reglages, textes
from contenus.models import Coordonnees, Identite, Notifications, Texte

pytestmark = pytest.mark.django_db


def _png(w: int, h: int, nom: str = "image.png") -> SimpleUploadedFile:
    buf = io.BytesIO()
    Image.new("RGBA", (w, h), (255, 120, 0, 255)).save(buf, "PNG")
    return SimpleUploadedFile(nom, buf.getvalue(), content_type="image/png")


def test_les_textes_d_origine_sont_crees_par_la_migration():
    attendus = textes.defauts()
    assert Texte.objects.count() == len(attendus) > 200
    t = Texte.objects.get(cle="ouverture.titre")
    assert t.valeur == t.defaut == "Vous avez l’idée. Nous la forgeons."
    assert t.rubrique == "Accueil · Ouverture"


def test_api_du_site_par_defaut(client):
    data = client.get("/api/site").json()
    assert data["textes"] == {}
    assert data["parametres"]["identite"]["nom"] == "CyrSoftLab"
    assert data["parametres"]["referencement"]["indexation"] is True
    # Aucun réglage réservé à l'équipe dans la réponse publique.
    brut = json.dumps(data)
    assert "email_alertes" not in brut and "budget_assistant" not in brut


def test_api_du_site_renvoie_les_modifications(client):
    t = Texte.objects.get(cle="ouverture.titre")
    t.valeur = "Votre idée, notre atelier."
    t.save()
    coord = Coordonnees.charger()
    coord.whatsapp = "+228 90 00 00 00"
    coord.facebook = "https://facebook.com/cyrsoftlab"
    coord.save()
    data = client.get("/api/site").json()
    assert data["textes"] == {"ouverture.titre": "Votre idée, notre atelier."}
    assert data["parametres"]["coordonnees"]["whatsapp"] == "+228 90 00 00 00"
    assert data["parametres"]["coordonnees"]["reseaux"] == {"facebook": "https://facebook.com/cyrsoftlab"}


def test_synchronisation_garde_les_textes_modifies(monkeypatch):
    modifie = Texte.objects.get(cle="ouverture.titre")
    modifie.valeur = "Texte de l'équipe"
    modifie.save()
    entrees = textes.defauts()
    for e in entrees:
        if e["cle"] in ("ouverture.titre", "ouverture.introduction"):
            e["defaut"] = "Nouveau texte d'origine"
    entrees = [e for e in entrees if e["cle"] != "ouverture.bouton_secondaire"]
    entrees.append({**entrees[0], "cle": "ouverture.nouveau", "defaut": "Ajouté", "ordre": 999})
    monkeypatch.setattr(textes, "defauts", lambda: entrees)

    bilan = textes.synchroniser()

    assert bilan == {"crees": 1, "maj": 2, "retires": 1}
    assert Texte.objects.get(cle="ouverture.titre").valeur == "Texte de l'équipe"
    assert Texte.objects.get(cle="ouverture.introduction").valeur == "Nouveau texte d'origine"
    assert Texte.objects.get(cle="ouverture.nouveau").valeur == "Ajouté"
    assert not Texte.objects.filter(cle="ouverture.bouton_secondaire").exists()


def test_reglages_de_l_admin_avant_l_environnement(settings):
    settings.CONTACT_WHATSAPP = "+228 11 11 11 11"
    settings.TEAM_ALERT_EMAIL = "env@exemple.tg"
    settings.LLM_BUDGET_MENSUEL = "12,5"
    assert reglages.whatsapp() == "+228 11 11 11 11"
    assert reglages.email_alertes() == "env@exemple.tg"
    assert reglages.budget_assistant() == Decimal("12.5")

    Coordonnees.objects.update_or_create(pk=1, defaults={"whatsapp": "+228 22 22 22 22"})
    Notifications.objects.update_or_create(
        pk=1, defaults={"email_alertes": "admin@exemple.tg", "budget_assistant": 30}
    )
    assert reglages.whatsapp() == "+228 22 22 22 22"
    assert reglages.email_alertes() == "admin@exemple.tg"
    assert reglages.budget_assistant() == Decimal("30")


def test_l_administrateur_modifie_un_texte(client_admin):
    t = Texte.objects.get(cle="conclusion.titre")
    url = reverse("admin:contenus_texte_change", args=[t.pk])
    assert client_admin.get(url).status_code == 200

    r = client_admin.post(url, {"valeur": "Parlons-en."})
    assert r.status_code == 302
    t.refresh_from_db()
    assert t.valeur == "Parlons-en." and t.modifie

    r = client_admin.post(url, {"valeur": "x" * (t.longueur_max + 1)})
    assert r.status_code == 200 and "Texte trop long" in r.content.decode()
    r = client_admin.post(url, {"valeur": "   "})
    assert r.status_code == 200 and "texte vide" in r.content.decode()

    client_admin.post(url, {"valeur": "", "retablir": "on"})
    t.refresh_from_db()
    assert t.valeur == t.defaut and not t.modifie


def test_fiches_uniques_et_images(client_admin):
    liste = client_admin.get(reverse("admin:contenus_identite_changelist"))
    assert liste.status_code == 302 and liste.url.endswith("/contenus/identite/1/change/")
    url = reverse("admin:contenus_identite_change", args=[1])
    base = {"nom": "CyrSoftLab", "slogan": "Slogan"}

    r = client_admin.post(url, {**base, "favicon": _png(64, 48)})
    assert r.status_code == 200 and "carrée" in r.content.decode()
    r = client_admin.post(url, {**base, "favicon": _png(32, 32)})
    assert "trop petite" in r.content.decode()

    r = client_admin.post(url, {**base, "favicon": _png(192, 192)})
    assert r.status_code == 302
    assert Identite.charger().favicon.name.startswith("site/")
    assert reglages.public()["identite"]["favicon"].startswith("/media/site/")


def test_le_commercial_n_a_pas_acces_a_la_rubrique_site(client_commercial):
    for name, args in [
        ("admin:contenus_texte_changelist", []),
        ("admin:contenus_identite_change", [1]),
        ("admin:contenus_a_completer", []),
    ]:
        assert client_commercial.get(reverse(name, args=args)).status_code == 403


def test_page_a_completer(client_admin, settings):
    settings.SITE_URL = "http://localhost:3000"
    r = client_admin.get(reverse("admin:contenus_a_completer"))
    page = r.content.decode()
    assert r.status_code == 200
    assert "Raison sociale" in page and "Envoi des e-mails (SMTP)" in page
    avant = a_completer.manquants(a_completer.OBLIGATOIRE)
    Coordonnees.objects.update_or_create(pk=1, defaults={"email": "contact@exemple.tg"})
    assert a_completer.manquants(a_completer.OBLIGATOIRE) == avant - 1


def test_un_enregistrement_rafraichit_le_site(settings, monkeypatch, django_capture_on_commit_callbacks):
    settings.WEB_INTERNAL_URL = "http://web:3000"
    settings.REVALIDATION_SECRET = "secret-de-test"  # noqa: S105
    appels = []

    class Reponse:
        status = 204

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    def urlopen(req, timeout):
        appels.append((req.full_url, req.get_header("X-revalidation"), req.get_method()))
        return Reponse()

    monkeypatch.setattr("contenus.tasks.urllib.request.urlopen", urlopen)
    with django_capture_on_commit_callbacks(execute=True):
        t = Texte.objects.get(cle="pied.contact")
        t.valeur = "Nous joindre"
        t.save()
    assert appels == [("http://web:3000/interne/revalider", "secret-de-test", "POST")]
