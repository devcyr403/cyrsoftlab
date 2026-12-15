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
