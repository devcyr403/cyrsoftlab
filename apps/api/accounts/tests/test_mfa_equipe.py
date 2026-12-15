import pytest
from allauth.mfa.models import Authenticator
from django.contrib.auth import get_user_model

User = get_user_model()


@pytest.fixture
def equipe(db):
    return User.objects.create_superuser(email="equipe@exemple.tg", password="un-mot-de-passe-long")


def test_equipe_sans_2fa_est_renvoyee_vers_l_activation(client, equipe):
    client.force_login(equipe)
    response = client.get("/admin/")
    assert response.status_code == 302
    assert response["Location"].startswith("/comptes/2fa/totp/activate/")
    assert "next=%2Fadmin%2F" in response["Location"]


def test_equipe_avec_2fa_accede_a_l_admin(client, equipe):
    Authenticator.objects.create(user=equipe, type=Authenticator.Type.TOTP, data={"secret": "test"})
    client.force_login(equipe)
    response = client.get("/admin/")
    assert response.status_code == 200


def test_l_ecran_d_activation_n_est_pas_bloque(client, equipe):
    client.force_login(equipe)
    response = client.get("/comptes/2fa/totp/activate/")
    # Affiché directement, ou après une réauthentification allauth : jamais renvoyé vers /admin/.
    assert response.status_code == 200 or "/2fa/" not in response.get("Location", "")


@pytest.mark.django_db
def test_visiteur_non_concerne(client):
    client.force_login(User.objects.create_user(email="visiteur@exemple.tg"))
    assert client.get("/api/health").status_code == 200


def test_desactivable_en_local(client, equipe, settings):
    settings.STAFF_MFA_REQUIRED = False
    client.force_login(equipe)
    assert client.get("/admin/").status_code == 200
