from datetime import UTC, date, datetime, timedelta
from io import StringIO

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError

from analytics.models import Event
from booking.models import Appointment, MeetingFormat
from leads.models import Lead
from tableau import dashboard

User = get_user_model()


def demo(*args):
    out = StringIO()
    call_command("donnees_demo", *args, stdout=out)
    return out.getvalue()


def test_donnees_demo_creees_puis_supprimees(client_admin, administrateur):
    demo()
    users = User.objects.filter(email__startswith="demo-", email__endswith="@exemple.tg").all
    assert users().count() == 6
    assert all(u.last_name == "[DÉMO]" for u in users())
    assert all(lead.need.startswith("[DÉMO]") for lead in Lead.objects.all())
    assert Appointment.objects.filter(host=administrateur).count() == 5
    assert Event.objects.filter(path="[DÉMO]").exists()
    assert mail.outbox == []
    assert "[Données de démo]" in client_admin.get("/admin/").content.decode()
    # Relancer ne duplique rien.
    assert "existent déjà" in demo()
    assert users().count() == 6

    demo("--supprimer")
    assert not users().exists()
    assert not Lead.objects.exists()
    assert not Appointment.objects.exists()
    assert not Event.objects.exists()
    assert administrateur in User.objects.all()


@pytest.mark.django_db
def test_donnees_demo_sans_equipe():
    with pytest.raises(CommandError):
        demo()


@pytest.mark.django_db
def test_migration_des_anciens_statuts():
    module = __import__("leads.migrations.0002_suivi_des_prospects", fromlist=["statuts"])
    user = User.objects.create_user(email="p@exemple.tg")
    leads = [Lead.objects.create(user=user) for _ in range(3)]
    for lead, old in zip(leads, ["en_cours", "gagne", "sans_suite"], strict=True):
        Lead.objects.filter(pk=lead.pk).update(status=old)
    module.statuts(apps, None)
    assert [Lead.objects.get(pk=lead.pk).status for lead in leads] == ["a_rappeler", "client", "perdu"]


# ---------- Calculs du tableau (Lomé = UTC) ----------

MARDI = datetime(2027, 1, 5, 9, 0, tzinfo=UTC)


def test_semaine_commence_le_lundi_et_saute_le_week_end():
    assert dashboard.week_start(MARDI, UTC) == date(2027, 1, 4)
    assert dashboard.week_start(datetime(2027, 1, 9, 9, tzinfo=UTC), UTC) == date(2027, 1, 11)


def test_semaine_place_les_rendez_vous_et_marque_le_prochain(administrateur):
    visiteur = User.objects.create_user(email="v@exemple.tg", first_name="Ama")
    fmt = MeetingFormat.objects.get(code="visio")
    for day, hour in [(4, 10), (6, 11)]:
        start = datetime(2027, 1, day, hour, tzinfo=UTC)
        Appointment.objects.create(
            visitor=visiteur, host=administrateur, format=fmt, start=start, end=start + fmt.duration
        )
    days = dashboard.week(date(2027, 1, 4), MARDI)
    assert len(days) == 5
    assert [len(d.items) for d in days] == [1, 0, 1, 0, 0]
    assert days[1].today
    assert not days[0].items[0].hot and days[2].items[0].hot
    assert days[2].items[0].time == "11:00"


@pytest.mark.django_db
def test_indicateurs_de_la_semaine():
    for _ in range(4):
        Event.objects.create(name=Event.Name.VISITE)
    Event.objects.create(name=Event.Name.RESERVATION)
    old = Event.objects.create(name=Event.Name.VISITE)
    Event.objects.filter(pk=old.pk).update(created_at=old.created_at - timedelta(days=10))
    kpis = {k["label"]: k for k in dashboard.kpis(datetime.now(UTC))}
    assert kpis["Visites · 7 j"]["value"] == "4"
    assert kpis["Visites · 7 j"]["trend"] == "+300 % sur la semaine"
    assert kpis["Conversion"]["value"].startswith("25")


@pytest.mark.django_db
def test_a_traiter_prend_les_nouveaux_et_les_actions_echues():
    user = User.objects.create_user(email="p@exemple.tg")
    nouveau = Lead.objects.create(user=user)
    echu = Lead.objects.create(
        user=user, status=Lead.Status.DEVIS_ENVOYE, next_action_at=MARDI - timedelta(days=1)
    )
    plus_tard = Lead.objects.create(
        user=user, status=Lead.Status.DEVIS_ENVOYE, next_action_at=MARDI + timedelta(days=3)
    )
    Lead.objects.create(user=user, status=Lead.Status.CLIENT)
    found = dashboard.todo(MARDI)
    assert set(found) == {nouveau, echu}
    assert plus_tard not in found


def test_nom_court_garde_l_etiquette_demo():
    assert dashboard.short_name(User(first_name="Awa", last_name="Koffi")) == "Awa K."
    assert dashboard.short_name(User(first_name="Prospect A", last_name="[DÉMO]")) == "Prospect A [DÉMO]"
    assert dashboard.short_name(User(email="kofi@exemple.tg")) == "kofi"
