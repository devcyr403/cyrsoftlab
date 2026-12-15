from datetime import UTC, datetime, timedelta

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from icalendar import Calendar

from booking.models import Appointment, MeetingFormat
from leads.models import Lead
from notifications import emails
from notifications.models import NotificationLog
from notifications.tasks import appointment_changed, purge_unverified_accounts

User = get_user_model()
DEBUT = datetime(2027, 1, 5, 10, 0, tzinfo=UTC)


@pytest.fixture
def rdv(db):
    hote = User.objects.create_user(email="equipe@exemple.tg", is_staff=True)
    visiteur = User.objects.create_user(email="visiteur@exemple.tg", first_name="Ama")
    return Appointment.objects.create(
        visitor=visiteur,
        host=hote,
        format=MeetingFormat.objects.get(code="visio"),
        start=DEBUT,
        end=DEBUT + timedelta(minutes=30),
        project="[DÉMO] Caisse du restaurant",
    )


def _ics(message) -> Calendar:
    (name, content, mimetype) = message.attachments[0]
    assert name == "rendez-vous.ics" and mimetype == "text/calendar"
    return Calendar.from_ical(content)


def test_confirmation_au_visiteur(rdv):
    message = emails.build(rdv, "confirmation", "visitor", "created")
    assert message.subject == "[CyrSoftLab] Votre rendez-vous est confirmé"
    assert message.to == ["visiteur@exemple.tg"]
    assert "mardi 5 janvier 2027" in message.body and "10:00 à 10:30 (GMT)" in message.body
    assert "/rendez-vous/" in message.body
    html = message.alternatives[0][0]
    assert emails.colors()["pill"] in html
    cal = _ics(message)
    assert cal["method"] == "REQUEST"
    event = cal.walk("VEVENT")[0]
    assert str(event["uid"]) == f"{rdv.public_id}@cyrsoftlab"
    assert event.decoded("dtstart") == DEBUT


def test_annulation_envoie_un_ics_cancel(rdv):
    rdv.sequence = 2
    message = emails.build(rdv, "annulation", "visitor", "cancelled")
    cal = _ics(message)
    assert cal["method"] == "CANCEL"
    assert cal.walk("VEVENT")[0]["sequence"] == 2


def test_demande_de_rencontre_sans_ics(rdv):
    message = emails.build(rdv, "demande", "visitor", "created")
    assert message.attachments == []


def test_alerte_equipe(rdv, settings):
    message = emails.build(rdv, "equipe", "team", "created")
    assert message.to == ["equipe@exemple.tg"]
    assert "[DÉMO] Caisse du restaurant" in message.body
    settings.TEAM_ALERT_EMAIL = "alertes@exemple.tg"
    assert emails.build(rdv, "equipe", "team", "created").to == ["alertes@exemple.tg"]


def test_journal_des_envois(rdv, mailoutbox):
    appointment_changed(rdv.pk, "created")
    assert len(mailoutbox) == 2
    logs = NotificationLog.objects.order_by("audience")
    assert [(log.audience, log.kind, log.status) for log in logs] == [
        ("team", "equipe", "envoye"),
        ("visitor", "confirmation", "envoye"),
    ]


def test_echec_d_envoi_journalise(rdv, monkeypatch):
    def panne(*args, **kwargs):
        raise ConnectionError("SMTP injoignable")

    monkeypatch.setattr("django.core.mail.EmailMultiAlternatives.send", panne)
    # En mode synchrone (tests), les nouvelles tentatives s'enchaînent puis l'échec reste journalisé.
    appointment_changed(rdv.pk, "created")
    log = NotificationLog.objects.get(audience="visitor")
    assert log.status == "echec" and "SMTP injoignable" in log.error


@pytest.mark.django_db
def test_purge_des_comptes_non_verifies():
    from allauth.account.models import EmailAddress

    vieux = timezone.now() - timedelta(hours=25)
    oublie = User.objects.create_user(email="oublie@exemple.tg")
    verifie = User.objects.create_user(email="verifie@exemple.tg")
    EmailAddress.objects.create(user=verifie, email=verifie.email, verified=True, primary=True)
    recent = User.objects.create_user(email="recent@exemple.tg")
    equipe = User.objects.create_user(email="equipe2@exemple.tg", is_staff=True)
    # Prospect laissé par l'assistant : l'adresse n'est pas vérifiée, mais l'équipe doit le recontacter.
    prospect = User.objects.create_user(email="prospect@exemple.tg")
    Lead.objects.create(user=prospect, source=Lead.Source.ASSISTANT)
    User.objects.filter(pk__in=[oublie.pk, verifie.pk, equipe.pk, prospect.pk]).update(date_joined=vieux)

    assert purge_unverified_accounts() == 1
    assert set(User.objects.values_list("email", flat=True)) == {
        verifie.email, recent.email, equipe.email, prospect.email
    }  # fmt: skip
