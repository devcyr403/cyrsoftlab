"""Lot 8 : fiche « Suivi marketing », formats d'identifiants, API publique, admin."""

import pytest
from django.core.exceptions import ValidationError
from django.urls import reverse

from contenus import reglages
from contenus.models import SuiviMarketing

pytestmark = pytest.mark.django_db

VALIDES = {
    "meta_pixel_id": "1234567890123456",
    "ga4_mesure_id": "G-ABCDE12345",
    "ads_conversion_id": "AW-123456789",
    "ads_libelle": "AbC_dEf-123",
    "tiktok_pixel_id": "C1A2B3C4D5E6F7G8H9",
}


@pytest.mark.parametrize("champ", list(VALIDES))
def test_les_formats_valides_sont_acceptes(champ):
    SuiviMarketing(**{champ: VALIDES[champ]}).full_clean()


@pytest.mark.parametrize(
    ("champ", "valeur"),
    [
        ("meta_pixel_id", "12ab"),
        ("meta_pixel_id", "12345678'];alert(1)"),
        ("meta_pixel_id", "١٢٣٤٥٦٧٨٩٠"),
        ("meta_pixel_id", "1234567890\n"),
        ("ga4_mesure_id", "g-abcde12345"),
        ("ga4_mesure_id", "G-ABCDE12345\n"),
        ("ads_conversion_id", "AW-12"),
        ("ads_conversion_id", "AW-123456789/abc"),
        ("ads_conversion_id", "AW-123456789\n"),
        ("ads_conversion_id", "AW-１２３４５６"),
        ("ads_libelle", "a b c d e f"),
        ("ads_libelle", "abc'def_ghi"),
        ("ads_libelle", "AbC_dEf-123\n"),
        ("tiktok_pixel_id", "abc"),
        ("tiktok_pixel_id", "C1A2B3C4D5E6F7G8H9\n"),
        ("meta_pixel_id", "1" * 9),
        ("ga4_mesure_id", "G-ABCDE"),
        ("tiktok_pixel_id", "A" * 9),
    ],
)
def test_les_formats_dangereux_ou_faux_sont_refuses(champ, valeur):
    with pytest.raises(ValidationError) as erreur:
        SuiviMarketing(**{champ: valeur}).full_clean()
    assert champ in erreur.value.message_dict


@pytest.mark.parametrize(
    ("champ", "valeur"),
    [
        ("meta_pixel_id", "1" * 10),
        ("meta_pixel_id", "1" * 20),
        ("ga4_mesure_id", "G-ABCDEF"),
        ("tiktok_pixel_id", "A" * 10),
    ],
)
def test_les_bornes_de_longueur_sont_acceptees(champ, valeur):
    SuiviMarketing(**{champ: valeur}).full_clean()


@pytest.mark.parametrize(
    ("actif", "manquant"),
    [
        ("meta_actif", "meta_pixel_id"),
        ("ga4_actif", "ga4_mesure_id"),
        ("ads_actif", "ads_conversion_id"),
        ("ads_actif", "ads_libelle"),
        ("tiktok_actif", "tiktok_pixel_id"),
    ],
)
def test_une_integration_active_doit_etre_complete(actif, manquant):
    valeurs = {k: v for k, v in VALIDES.items() if k != manquant}
    with pytest.raises(ValidationError) as erreur:
        SuiviMarketing(**{actif: True, **valeurs}).full_clean()
    assert manquant in erreur.value.message_dict


def test_une_integration_inactive_peut_rester_vide():
    SuiviMarketing().full_clean()


def _enregistrer(**valeurs):
    SuiviMarketing.objects.update_or_create(pk=1, defaults=valeurs)


def test_une_fiche_vide_n_expose_rien(client):
    assert client.get("/api/site").json()["parametres"]["suivi"] == {}


def test_les_integrations_actives_et_completes_sont_exposees(client):
    _enregistrer(
        meta_actif=True,
        meta_pixel_id=VALIDES["meta_pixel_id"],
        ga4_actif=True,
        ga4_mesure_id=VALIDES["ga4_mesure_id"],
        ads_actif=True,
        ads_conversion_id=VALIDES["ads_conversion_id"],
        ads_libelle=VALIDES["ads_libelle"],
        tiktok_actif=True,
        tiktok_pixel_id=VALIDES["tiktok_pixel_id"],
    )
    assert client.get("/api/site").json()["parametres"]["suivi"] == {
        "meta": {"pixel_id": "1234567890123456"},
        "ga4": {"mesure_id": "G-ABCDE12345"},
        "ads": {"conversion_id": "AW-123456789", "libelle": "AbC_dEf-123"},
        "tiktok": {"pixel_id": "C1A2B3C4D5E6F7G8H9"},
    }


def test_une_integration_desactivee_n_est_plus_exposee_mais_garde_son_identifiant(client):
    _enregistrer(
        meta_actif=False,
        meta_pixel_id=VALIDES["meta_pixel_id"],
        ga4_actif=True,
        ga4_mesure_id="G-ABCDE12345",
    )
    assert client.get("/api/site").json()["parametres"]["suivi"] == {"ga4": {"mesure_id": "G-ABCDE12345"}}
    assert SuiviMarketing.charger().meta_pixel_id == VALIDES["meta_pixel_id"]


def test_les_donnees_incompletes_ne_sont_pas_exposees(client):
    # Écrites hors de l'admin (shell, import) : l'API ne doit jamais envoyer une balise à moitié configurée.
    _enregistrer(ads_actif=True, ads_conversion_id="AW-123456789", ads_libelle="", meta_actif=True)
    assert reglages.public()["suivi"] == {}


def test_un_enregistrement_du_suivi_rafraichit_le_site(monkeypatch, django_capture_on_commit_callbacks):
    appels = []
    monkeypatch.setattr("contenus.tasks.rafraichir_site.delay", lambda: appels.append(1))
    fiche = SuiviMarketing.charger()  # crée la fiche hors du bloc : seul l'enregistrement est compté
    with django_capture_on_commit_callbacks(execute=True):
        fiche.meta_actif = False
        fiche.save()
    assert appels == [1]


URL = "admin:contenus_suivimarketing_change"


def _url():
    # La fiche n'existe qu'une fois chargée (la liste de l'admin la crée) : on la crée avant de viser sa page.
    return reverse(URL, args=[SuiviMarketing.charger().pk])


def test_l_administrateur_active_puis_desactive(client_admin):
    # La liste crée la fiche et y redirige, comme en usage réel.
    liste = client_admin.get(reverse("admin:contenus_suivimarketing_changelist"))
    assert liste.status_code == 302 and liste.url.endswith("/contenus/suivimarketing/1/change/")
    url = _url()

    reponse = client_admin.post(url, {"meta_actif": "on", "meta_pixel_id": "1234567890", "_save": "1"})
    assert reponse.status_code == 302
    assert reglages.public()["suivi"] == {"meta": {"pixel_id": "1234567890"}}

    # Case décochée : désactivée, identifiant conservé.
    reponse = client_admin.post(url, {"meta_pixel_id": "1234567890", "_save": "1"})
    assert reponse.status_code == 302
    assert reglages.public()["suivi"] == {}
    assert SuiviMarketing.charger().meta_pixel_id == "1234567890"


def test_l_admin_refuse_une_integration_active_sans_identifiant(client_admin):
    reponse = client_admin.post(_url(), {"ga4_actif": "on", "_save": "1"})
    assert reponse.status_code == 200
    assert "Obligatoire pour activer Google Analytics 4" in reponse.content.decode()
    assert SuiviMarketing.charger().ga4_actif is False


def test_l_admin_refuse_un_identifiant_mal_forme(client_admin):
    reponse = client_admin.post(
        _url(), {"tiktok_actif": "on", "tiktok_pixel_id": "x'; alert(1)//", "_save": "1"}
    )
    assert reponse.status_code == 200
    assert SuiviMarketing.charger().tiktok_pixel_id == ""


def test_la_page_affiche_l_aide_de_chaque_champ(client_admin):
    page = client_admin.get(_url()).content.decode()
    for champ in ("meta_pixel_id", "ga4_mesure_id", "ads_conversion_id", "ads_libelle", "tiktok_pixel_id"):
        assert f'name="{champ}"' in page
        # Unfold affiche l'aide telle quelle (texte du développeur, non échappé).
        assert SuiviMarketing._meta.get_field(champ).help_text in page


def test_la_page_rappelle_une_seule_fois_l_accord_du_visiteur(client_admin):
    page = client_admin.get(_url()).content.decode()
    assert page.count("Les balises ne se chargent qu'avec l'accord du visiteur") == 1
    assert page.index("Les balises ne se chargent") < page.index("Meta Pixel (Facebook")
    # Recommandation : les balises ne doivent pas lire les champs de formulaire du site.
    assert page.count("la correspondance avancée automatique") == 1
    assert "mesure améliorée" in page


def test_le_commercial_n_a_pas_acces_au_suivi(client_commercial):
    assert client_commercial.get(_url()).status_code == 403


def test_le_menu_de_l_administrateur_propose_le_suivi(client_admin):
    page = client_admin.get(reverse("admin:index")).content.decode()
    assert "/admin/contenus/suivimarketing/" in page
