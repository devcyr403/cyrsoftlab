import pytest

pytestmark = pytest.mark.django_db
URL = "/api/erreurs"


def test_sans_dsn_le_rapport_est_ignore(client):
    r = client.post(URL, {"message": "boum"}, content_type="application/json")
    assert r.status_code == 204


def test_rapport_relaye_et_limite(client, settings, monkeypatch):
    import sentry_sdk

    settings.SENTRY_DSN = "https://cle@erreurs.exemple.tg/1"
    envoyes = []
    monkeypatch.setattr(sentry_sdk, "capture_message", lambda msg, level: envoyes.append(msg))
    for _ in range(31):
        r = client.post(URL, {"message": "boum", "path": "/reserver?x=1"}, content_type="application/json")
        assert r.status_code == 204
    assert len(envoyes) == 30
    assert envoyes[0] == "Site (navigateur) : boum"


def test_message_trop_long(client):
    r = client.post(URL, {"message": "x" * 501}, content_type="application/json")
    assert r.status_code == 422
