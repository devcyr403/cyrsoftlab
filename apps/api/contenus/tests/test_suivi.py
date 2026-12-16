"""Lot 8 : fiche « Suivi marketing », formats d'identifiants, API publique, admin."""

import pytest
from django.core.exceptions import ValidationError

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
        ("meta_pixel_id", "1234567890'; alert(1)//"),
        ("meta_pixel_id", "1234567890\n"),
        ("ga4_mesure_id", "g-abcde12345"),
        ("ga4_mesure_id", "G-ABCDE12345\n"),
        ("ads_conversion_id", "AW-12"),
        ("ads_conversion_id", "AW-123456789/abc"),
        ("ads_libelle", "a b c d e f"),
        ("ads_libelle", "abc'def_ghi"),
        ("tiktok_pixel_id", "abc"),
        ("tiktok_pixel_id", "C1A2B3C4D5E6F7G8H9\n"),
    ],
)
def test_les_formats_dangereux_ou_faux_sont_refuses(champ, valeur):
    with pytest.raises(ValidationError) as erreur:
        SuiviMarketing(**{champ: valeur}).full_clean()
    assert champ in erreur.value.message_dict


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
