"""Équipe de test : un administrateur et un commercial, chacun avec 2FA et des horaires."""

import pytest
from allauth.mfa.models import Authenticator
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command

from accounts.roles import ADMINISTRATEUR, COMMERCIAL

User = get_user_model()


def _membre(email: str, group: str):
    user = User.objects.create_user(email=email, password="un-mot-de-passe-long", is_staff=True)
    user.groups.add(Group.objects.get(name=group))
    Authenticator.objects.create(user=user, type=Authenticator.Type.TOTP, data={"secret": "test"})
    call_command("horaires_par_defaut", user.email, stdout=open("/dev/null", "w"))  # noqa: SIM115
    return user


@pytest.fixture
def administrateur(db):
    return _membre("admin@exemple.tg", ADMINISTRATEUR)


@pytest.fixture
def commercial(db):
    return _membre("commercial@exemple.tg", COMMERCIAL)


@pytest.fixture
def client_admin(client, administrateur):
    client.force_login(administrateur)
    return client


@pytest.fixture
def client_commercial(client, commercial):
    client.force_login(commercial)
    return client
