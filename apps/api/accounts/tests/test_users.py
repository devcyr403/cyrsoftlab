import pytest
from django.contrib.auth import get_user_model
from django.core import mail

User = get_user_model()


@pytest.mark.django_db
def test_creation_visiteur_sans_mot_de_passe():
    user = User.objects.create_user(email="Visiteur@Exemple.TG")
    assert user.email == "visiteur@exemple.tg"
    assert not user.has_usable_password()
    assert not user.is_staff
    assert str(user) == "visiteur@exemple.tg"


@pytest.mark.django_db
def test_creation_super_utilisateur():
    admin = User.objects.create_superuser(email="equipe@exemple.tg", password="un-mot-de-passe-long")
    assert admin.is_staff and admin.is_superuser
    assert admin.check_password("un-mot-de-passe-long")


@pytest.mark.django_db
def test_super_utilisateur_exige_un_mot_de_passe():
    with pytest.raises(ValueError):
        User.objects.create_superuser(email="equipe@exemple.tg", password=None)


@pytest.mark.django_db
def test_email_obligatoire():
    with pytest.raises(ValueError):
        User.objects.create_user(email="")


@pytest.mark.django_db
def test_demande_de_code_de_connexion_envoie_un_code_a_6_chiffres(client):
    User.objects.create_user(email="visiteur@exemple.tg")
    response = client.post("/comptes/login/code/", {"email": "visiteur@exemple.tg"})
    assert response.status_code == 302
    assert len(mail.outbox) == 1
    import re

    assert re.search(r"\b\d{6}\b", mail.outbox[0].body)
    assert mail.outbox[0].subject.startswith("[CyrSoftLab] ")


@pytest.mark.django_db
def test_equipe_se_connecte_avec_mot_de_passe_puis_code_totp(client):
    from allauth.account.models import EmailAddress
    from allauth.mfa.totp.internal.auth import (
        TOTP,
        format_hotp_value,
        generate_totp_secret,
        hotp_value,
        yield_hotp_counters_from_time,
    )

    equipe = User.objects.create_superuser(email="equipe@exemple.tg", password="un-mot-de-passe-long")
    EmailAddress.objects.create(user=equipe, email=equipe.email, verified=True, primary=True)
    secret = generate_totp_secret()
    TOTP.activate(equipe, secret)

    response = client.post(
        "/comptes/login/", {"login": "equipe@exemple.tg", "password": "un-mot-de-passe-long"}
    )
    assert response.status_code == 302
    assert "/2fa/authenticate/" in response["Location"]
    assert "_auth_user_id" not in client.session

    code = format_hotp_value(hotp_value(secret, next(yield_hotp_counters_from_time())))
    response = client.post(response["Location"], {"code": code})
    assert response.status_code == 302
    assert client.get("/admin/").status_code == 200


@pytest.mark.django_db
def test_equipe_non_verifiee_doit_confirmer_son_email(client):
    User.objects.create_superuser(email="equipe@exemple.tg", password="un-mot-de-passe-long")
    response = client.post(
        "/comptes/login/", {"login": "equipe@exemple.tg", "password": "un-mot-de-passe-long"}
    )
    assert response.status_code == 302
    assert "confirm-email" in response["Location"]
    assert len(mail.outbox) == 1


@pytest.mark.django_db
def test_visiteur_sans_mot_de_passe_ne_peut_pas_se_connecter_par_mot_de_passe(client):
    User.objects.create_user(email="visiteur@exemple.tg")
    response = client.post(
        "/comptes/login/", {"login": "visiteur@exemple.tg", "password": "nimportequoi-123"}
    )
    assert response.status_code == 200
    assert "_auth_user_id" not in client.session
