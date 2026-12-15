import re

import pytest
from django.contrib.auth import get_user_model
from django.core import mail

User = get_user_model()
URL = "/api/comptes/preparer"


@pytest.mark.django_db
def test_preparer_cree_le_compte(client):
    r = client.post(URL, {"email": "Nouveau@Exemple.TG"}, content_type="application/json")
    assert r.status_code == 204
    assert User.objects.filter(email="nouveau@exemple.tg").exists()


@pytest.mark.django_db
def test_meme_reponse_pour_un_compte_existant(client):
    User.objects.create_user(email="connu@exemple.tg")
    r = client.post(URL, {"email": "connu@exemple.tg"}, content_type="application/json")
    assert r.status_code == 204 and r.content == b""
    assert User.objects.filter(email="connu@exemple.tg").count() == 1


@pytest.mark.django_db
def test_adresse_invalide(client):
    r = client.post(URL, {"email": "pas-une-adresse"}, content_type="application/json")
    assert r.status_code == 400
    assert not User.objects.exists()


@pytest.mark.django_db
def test_limite_par_adresse_ip(client):
    for i in range(20):
        client.post(URL, {"email": f"v{i}@exemple.tg"}, content_type="application/json")
    r = client.post(URL, {"email": "v21@exemple.tg"}, content_type="application/json")
    assert r.status_code == 429


@pytest.mark.django_db
def test_cookie_csrf(client):
    r = client.get("/api/comptes/csrf")
    assert r.status_code == 204 and "csrftoken" in r.cookies


@pytest.mark.django_db
def test_connexion_par_code_de_bout_en_bout():
    """Parcours du site : préparer, demander le code (allauth headless), le saisir."""
    from django.test import Client

    client = Client(enforce_csrf_checks=True)
    client.get("/api/comptes/csrf")
    csrf = {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value}
    client.post(URL, {"email": "ama@exemple.tg"}, content_type="application/json", **csrf)
    r = client.post(
        "/api/comptes/browser/v1/auth/code/request", {"email": "ama@exemple.tg"},
        content_type="application/json", **csrf,
    )  # fmt: skip
    assert r.status_code == 401  # allauth attend maintenant le code
    assert len(mail.outbox) == 1
    message = mail.outbox[0]
    code = re.search(r"connexion à CyrSoftLab : (\d{6})", message.body).group(1)
    r = client.post(
        "/api/comptes/browser/v1/auth/code/confirm", {"code": code}, content_type="application/json", **csrf
    )
    assert r.status_code == 200, r.content
    assert r.json()["data"]["user"]["email"] == "ama@exemple.tg"
    from allauth.account.models import EmailAddress

    assert EmailAddress.objects.get(email="ama@exemple.tg").verified


@pytest.mark.django_db
def test_compte_connecte(client):
    r = client.get("/api/comptes/moi")
    assert r.status_code == 200 and r.json() is None
    user = User.objects.create_user(email="ama@exemple.tg", first_name="Ama", company="[DÉMO] Chez Ama")
    client.force_login(user)
    assert client.get("/api/comptes/moi").json() == {
        "email": "ama@exemple.tg",
        "first_name": "Ama",
        "company": "[DÉMO] Chez Ama",
        "phone": "",
    }
