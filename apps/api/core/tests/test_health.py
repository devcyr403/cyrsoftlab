import pytest
from allauth.mfa.models import Authenticator

from core import health
from core.tasks import ping


@pytest.mark.django_db
def test_health_ok(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": True, "redis": True}


@pytest.mark.django_db
def test_health_degrade_si_redis_injoignable(client, monkeypatch):
    monkeypatch.setattr(health, "redis_ok", lambda: False)
    response = client.get("/api/health")
    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "db": True, "redis": False}


def test_tache_ping():
    assert ping.delay().get(timeout=5) == "pong"


@pytest.mark.django_db
def test_connexion_admin_passe_par_allauth(client):
    response = client.get("/admin/login/")
    assert response.status_code == 302
    assert response["Location"].startswith("/comptes/login/")


@pytest.mark.django_db
def test_admin_accessible_a_l_equipe(client, django_user_model):
    equipe = django_user_model.objects.create_superuser(
        email="equipe@exemple.tg", password="un-mot-de-passe-long"
    )
    Authenticator.objects.create(user=equipe, type=Authenticator.Type.TOTP, data={"secret": "test"})
    client.force_login(equipe)
    response = client.get("/admin/")
    assert response.status_code == 200
    assert "CyrSoftLab" in response.content.decode()


@pytest.mark.django_db
def test_admin_refuse_aux_visiteurs(client, django_user_model):
    client.force_login(django_user_model.objects.create_user(email="visiteur@exemple.tg"))
    assert client.get("/admin/login/").status_code == 403


def test_documentation_de_l_api_fermee_hors_developpement(client):
    assert client.get("/api/docs").status_code == 404
