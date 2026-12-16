"""Lot 8 : fiche « Suivi marketing », formats d'identifiants, API publique."""

import pytest
from django.core.exceptions import ValidationError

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
