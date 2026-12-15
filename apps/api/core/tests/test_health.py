import pytest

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
def test_admin_accessible(client):
    response = client.get("/admin/login/")
    assert response.status_code == 200
    assert "CyrSoftLab" in response.content.decode()
