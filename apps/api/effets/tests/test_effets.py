"""Effets saisonniers : API publique, validation, programmation, réinitialisation et admin."""

from datetime import timedelta

import pytest
from django.core.exceptions import ValidationError
from django.urls import reverse
from django.utils import timezone

from effets.models import SeasonalEffect

API = "/api/effets/saisonniers"


@pytest.fixture
def neige(db) -> SeasonalEffect:
    return SeasonalEffect.objects.get(kind="neige")


def test_la_neige_existe_et_est_desactivee_par_defaut(neige):
    assert neige.enabled is False
    assert neige.all_pages is True


def test_api_vide_tant_que_l_effet_est_desactive(client, neige):
    assert client.get(API).json() == {"effets": []}


def test_api_renvoie_l_effet_active(client, neige):
    neige.enabled = True
    neige.save()
    effets = client.get(API).json()["effets"]
    assert len(effets) == 1
    e = effets[0]
    assert e["kind"] == "neige"
    assert e["devices"] == ["mobile", "tablet", "desktop"]
    assert e["pages"] is None
    assert (e["densityPct"], e["sizeMin"], e["sizeMax"], e["windPct"]) == (100, 2.0, 6.0, 30)
    assert e["start"] is None
    assert e["end"] is None


def test_api_ne_demande_aucun_compte(client, neige):
    assert client.get(API).status_code == 200


def test_programmation(client, neige):
    now = timezone.now()
    neige.enabled = True

    neige.start_at, neige.end_at = now + timedelta(days=2), now + timedelta(days=9)
    neige.save()
    assert neige.schedule_state() == "programme"
    # Début à venir : renvoyé, le navigateur attend l'heure.
    assert client.get(API).json()["effets"][0]["start"] is not None

    neige.start_at, neige.end_at = now - timedelta(days=9), now - timedelta(days=1)
    neige.save()
    assert neige.schedule_state() == "termine"
    assert client.get(API).json() == {"effets": []}

    neige.start_at, neige.end_at = now - timedelta(days=1), now + timedelta(days=1)
    neige.save()
    assert neige.schedule_state() == "actif"
    assert len(client.get(API).json()["effets"]) == 1


def test_appareils_et_pages(client, neige):
    neige.enabled = True
    neige.on_mobile = False
    neige.all_pages = False
    neige.pages = "solutions/\n/reserver\n\n/solutions"
    neige.save()
    e = client.get(API).json()["effets"][0]
    assert e["devices"] == ["tablet", "desktop"]
    assert e["pages"] == ["/solutions", "/reserver"]


@pytest.mark.parametrize(
    "changes, field",
    [
        ({"size_min": 5, "size_max": 2}, "size_max"),
        ({"on_mobile": False, "on_tablet": False, "on_desktop": False}, "on_desktop"),
        ({"all_pages": False, "pages": "  \n "}, "pages"),
    ],
)
def test_validation(neige, changes, field):
    for k, v in changes.items():
        setattr(neige, k, v)
    with pytest.raises(ValidationError) as err:
        neige.full_clean()
    assert field in err.value.message_dict


def test_validation_de_la_fin_et_des_couleurs(neige):
    now = timezone.now()
    neige.start_at, neige.end_at = now, now - timedelta(hours=1)
    with pytest.raises(ValidationError) as err:
        neige.full_clean()
    assert "end_at" in err.value.message_dict

    neige.start_at = neige.end_at = None
    neige.color_night = "blanc"
    with pytest.raises(ValidationError) as err:
        neige.full_clean()
    assert "color_night" in err.value.message_dict

    neige.color_night, neige.color_day = "#FFFFFF", ""
    neige.full_clean()


@pytest.mark.parametrize(
    "field, value", [("density_pct", 500), ("speed_pct", 5), ("opacity_pct", 0), ("wind_pct", 101)]
)
def test_les_bornes_sont_imposees(neige, field, value):
    setattr(neige, field, value)
    with pytest.raises(ValidationError) as err:
        neige.full_clean()
    assert field in err.value.message_dict


def test_reinitialisation(neige):
    neige.enabled = True
    neige.intensity = "forte"
    neige.density_pct = 180
    neige.wind_pct = 90
    neige.color_night = "#AABBCC"
    neige.all_pages = False
    neige.pages = "/solutions"
    neige.on_mobile = False
    neige.end_at = timezone.now()
    neige.save()
    neige.reset_to_defaults()
    neige.refresh_from_db()
    defaults = SeasonalEffect(kind="neige")
    for f in SeasonalEffect._meta.concrete_fields:
        if f.name not in {"id", "updated_at"}:
            assert getattr(neige, f.name) == getattr(defaults, f.name), f.name


# --- Admin --------------------------------------------------------------------------------------


def _form(effet: SeasonalEffect, **changes) -> dict:
    data = {
        "intensity": effet.intensity,
        "density_pct": effet.density_pct,
        "max_particles": effet.max_particles,
        "size_min": effet.size_min,
        "size_max": effet.size_max,
        "opacity_pct": effet.opacity_pct,
        "color_night": effet.color_night,
        "color_day": effet.color_day,
        "speed_pct": effet.speed_pct,
        "wind_pct": effet.wind_pct,
        "on_mobile": "on",
        "on_tablet": "on",
        "on_desktop": "on",
        "all_pages": "on",
        "pages": "",
    }
    data.update(changes)
    return {k: v for k, v in data.items() if v is not False}


def test_l_administrateur_voit_la_liste_et_l_apercu(client_admin, neige):
    assert client_admin.get(reverse("admin:effets_seasonaleffect_changelist")).status_code == 200
    page = client_admin.get(reverse("admin:effets_seasonaleffect_change", args=[neige.pk]))
    assert page.status_code == 200
    body = page.content.decode()
    assert "Aperçu en direct" in body
    assert "/apercu-effets" in body


def test_le_commercial_n_a_pas_acces(client_commercial, neige):
    assert client_commercial.get(reverse("admin:effets_seasonaleffect_changelist")).status_code == 403
    r = client_commercial.get(reverse("admin:effets_seasonaleffect_change", args=[neige.pk]))
    assert r.status_code == 403


def test_enregistrement_depuis_l_admin(client_admin, neige):
    url = reverse("admin:effets_seasonaleffect_change", args=[neige.pk])
    data = _form(
        neige,
        enabled="on",
        intensity="forte",
        density_pct=130,
        wind_pct=60,
        color_night="#DDEEFF",
        on_mobile=False,
        all_pages=False,
        pages="/solutions\n/reserver",
        start_at_0="2026-12-01",
        start_at_1="08:00:00",
        end_at_0="2027-01-05",
        end_at_1="23:00:00",
    )
    r = client_admin.post(url, data)
    assert r.status_code == 302, r.content.decode()[:2000]
    neige.refresh_from_db()
    assert neige.enabled is True
    assert (neige.intensity, neige.density_pct, neige.wind_pct) == ("forte", 130, 60)
    assert neige.on_mobile is False
    assert neige.page_list() == ["/solutions", "/reserver"]
    assert neige.start_at.year == 2026
    assert neige.end_at.year == 2027


def test_l_admin_refuse_des_reglages_incoherents(client_admin, neige):
    url = reverse("admin:effets_seasonaleffect_change", args=[neige.pk])
    r = client_admin.post(url, _form(neige, size_min=6, size_max=2))
    assert r.status_code == 200
    neige.refresh_from_db()
    assert neige.size_min == 2.0


def test_reinitialisation_depuis_l_admin(client_admin, neige):
    neige.enabled = True
    neige.density_pct = 190
    neige.save()
    url = reverse("admin:effets_seasonaleffect_reset_one", args=[neige.pk])
    # GET : demande de confirmation, rien ne change.
    assert client_admin.get(url).status_code == 200
    neige.refresh_from_db()
    assert neige.density_pct == 190
    # POST : retour aux valeurs par défaut.
    assert client_admin.post(url).status_code == 302
    neige.refresh_from_db()
    assert (neige.enabled, neige.density_pct) == (False, 100)


def test_pas_d_ajout_ni_de_suppression(client_admin, neige):
    assert client_admin.get(reverse("admin:effets_seasonaleffect_add")).status_code == 403
    assert (
        client_admin.post(reverse("admin:effets_seasonaleffect_delete", args=[neige.pk])).status_code == 403
    )


def test_le_commercial_ne_reinitialise_pas(client_commercial, neige):
    url = reverse("admin:effets_seasonaleffect_reset_one", args=[neige.pk])
    assert client_commercial.post(url).status_code in {302, 403}
    neige.refresh_from_db()
    assert neige.density_pct == 100


# --- Cache de l'API publique --------------------------------------------------------------------


def test_un_enregistrement_est_visible_aussitot(client, neige):
    assert client.get(API).json() == {"effets": []}  # réponse mise en cache
    neige.enabled = True
    neige.save()  # le signal vide le cache
    assert len(client.get(API).json()["effets"]) == 1
    neige.enabled = False
    neige.save()
    assert client.get(API).json() == {"effets": []}


def test_la_reinitialisation_vide_aussi_le_cache(client, neige):
    neige.enabled = True
    neige.save()
    assert len(client.get(API).json()["effets"]) == 1
    neige.reset_to_defaults()
    assert client.get(API).json() == {"effets": []}
