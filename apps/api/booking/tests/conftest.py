"""Données communes des tests de réservation. Lomé est en UTC+0 : heures locales = heures UTC."""

from datetime import UTC, date, datetime

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command

from booking.models import MeetingFormat

User = get_user_model()

# Lundi 4 janvier 2027, 6 h : premier créneau possible à 10 h (délai de 4 h).
LUNDI = date(2027, 1, 4)
MAINTENANT = datetime(2027, 1, 4, 6, 0, tzinfo=UTC)


def at(hour: int, minute: int = 0, day: date = LUNDI) -> datetime:
    return datetime(day.year, day.month, day.day, hour, minute, tzinfo=UTC)


@pytest.fixture
def hote(db):
    user = User.objects.create_user(email="equipe@exemple.tg", is_staff=True)
    call_command("horaires_par_defaut", user.email, stdout=open("/dev/null", "w"))  # noqa: SIM115
    return user


@pytest.fixture
def visiteur(db):
    return User.objects.create_user(email="visiteur@exemple.tg", first_name="Ama")


@pytest.fixture
def autre_visiteur(db):
    return User.objects.create_user(email="autre@exemple.tg")


@pytest.fixture
def visio(db):
    return MeetingFormat.objects.get(code="visio")


@pytest.fixture
def rencontre(db):
    return MeetingFormat.objects.get(code="rencontre")
