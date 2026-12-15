import pytest
from django.core.cache import cache

from analytics import api as module
from analytics.models import Event

URL = "/api/statistiques/evenements"


def post(client, **data):
    return client.post(URL, data, content_type="application/json")


@pytest.mark.django_db
def test_evenement_enregistre_sans_donnee_personnelle(client):
    response = post(client, name="solution", path="/solutions/Restauration?utm=x#haut", detail="restauration")
    assert response.status_code == 204
    event = Event.objects.get()
    assert (event.name, event.path, event.detail) == ("solution", "/solutions/restauration", "restauration")


@pytest.mark.django_db
def test_nom_inconnu_ou_reserve_ignore(client):
    assert post(client, name="reservation").status_code == 204
    assert post(client, name="nimporte").status_code == 204
    assert not Event.objects.exists()


@pytest.mark.django_db
def test_chemin_suspect_vide(client):
    post(client, name="visite", path="/<script>", detail="a b")
    event = Event.objects.get()
    assert event.path == "" and event.detail == ""


@pytest.mark.django_db
def test_limite_par_adresse(client, monkeypatch):
    monkeypatch.setattr(module, "LIMIT_PER_HOUR", 2)
    for _ in range(4):
        assert post(client, name="visite").status_code == 204
    assert Event.objects.count() == 2
    cache.clear()
