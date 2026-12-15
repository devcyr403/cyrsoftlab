from datetime import UTC, datetime, timedelta

import pytest
from django.contrib.auth import get_user_model

from booking.models import Appointment, BookingPolicy, MeetingFormat
from notifications.models import NotificationLog
from notifications.tasks import send_reminders

User = get_user_model()
DEBUT = datetime(2027, 1, 6, 10, 0, tzinfo=UTC)
VEILLE = NotificationLog.Kind.RAPPEL_VEILLE
HEURE = NotificationLog.Kind.RAPPEL_HEURE


@pytest.fixture
def rdv(db):
    hote = User.objects.create_user(email="equipe@exemple.tg", is_staff=True)
    visiteur = User.objects.create_user(email="visiteur@exemple.tg", first_name="Ama")
    a = Appointment.objects.create(
        visitor=visiteur, host=hote, format=MeetingFormat.objects.get(code="visio"),
        start=DEBUT, end=DEBUT + timedelta(minutes=30), project="[DÉMO] Caisse",
    )  # fmt: skip
    # Réservé trois jours avant.
    Appointment.objects.filter(pk=a.pk).update(created_at=DEBUT - timedelta(days=3))
    a.refresh_from_db()
    return a


def _kinds():
    return list(NotificationLog.objects.order_by("pk").values_list("kind", flat=True))


def test_rappel_la_veille_puis_une_heure_avant(rdv, mailoutbox):
    assert send_reminders(now=DEBUT - timedelta(hours=25)) == 0
    assert send_reminders(now=DEBUT - timedelta(hours=23, minutes=58)) == 1
    assert send_reminders(now=DEBUT - timedelta(hours=23, minutes=53)) == 0  # pas de doublon
    assert send_reminders(now=DEBUT - timedelta(minutes=58)) == 1
    assert _kinds() == [VEILLE, HEURE]
    assert [m.to for m in mailoutbox] == [["visiteur@exemple.tg"]] * 2
    assert "approche" in mailoutbox[0].body and "bientôt l’heure" in mailoutbox[1].body


def test_pas_de_rappel_veille_si_reserve_le_jour_meme(rdv):
    Appointment.objects.filter(pk=rdv.pk).update(created_at=DEBUT - timedelta(hours=5))
    assert send_reminders(now=DEBUT - timedelta(hours=4)) == 0
    assert send_reminders(now=DEBUT - timedelta(minutes=55)) == 1
    assert _kinds() == [HEURE]


def test_pas_de_rappel_pour_un_rendez_vous_annule_ou_demande(rdv):
    rdv.status = Appointment.Status.ANNULE
    rdv.save()
    assert send_reminders(now=DEBUT - timedelta(minutes=30)) == 0
    rdv.status = Appointment.Status.DEMANDE
    rdv.save()
    assert send_reminders(now=DEBUT - timedelta(minutes=30)) == 0


def test_un_report_relance_les_rappels(rdv):
    send_reminders(now=DEBUT - timedelta(minutes=30))
    nouveau = DEBUT + timedelta(days=1)
    Appointment.objects.filter(pk=rdv.pk).update(
        start=nouveau, end=nouveau + timedelta(minutes=30), sequence=1, status=Appointment.Status.REPORTE
    )
    assert send_reminders(now=nouveau - timedelta(minutes=30)) == 1
    assert list(NotificationLog.objects.values_list("event", flat=True).order_by("pk")) == ["v0", "v1"]


def test_delais_reglables_et_desactivables(rdv):
    policy = BookingPolicy.current()
    policy.reminder_long_hours = 0
    policy.reminder_short_minutes = 120
    policy.save()
    assert send_reminders(now=DEBUT - timedelta(hours=20)) == 0
    assert send_reminders(now=DEBUT - timedelta(minutes=110)) == 1
    assert _kinds() == [HEURE]
