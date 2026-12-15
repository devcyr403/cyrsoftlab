"""Lot 6 : export des données, demande et traitement de la suppression, purge des prospects, journal."""

import json
from datetime import timedelta

import pytest
from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.core import mail
from django.utils import timezone

from accounts.models import DeletionRequest
from accounts.privacy import purge_stale_leads
from assistant.models import Conversation, Message
from booking.models import Appointment, MeetingFormat
from leads.models import Lead, Note
from notifications.models import NotificationLog

User = get_user_model()
API = "/api/comptes"


@pytest.fixture
def visiteur(db, administrateur):
    user = User.objects.create_user(email="ama@exemple.tg", first_name="Ama", company="[DÉMO] Maquis")
    lead = Lead.objects.create(user=user, need="[DÉMO] Réservations", source=Lead.Source.ASSISTANT)
    Note.objects.create(lead=lead, text="Note interne de l'équipe.")
    conversation = Conversation.objects.create(mode="guide", lead=lead)
    Message.objects.create(conversation=conversation, role="visiteur", text="Bonjour, ama@exemple.tg")
    debut = timezone.now() + timedelta(days=3)
    Appointment.objects.create(
        visitor=user, host=administrateur, format=MeetingFormat.objects.get(code="visio"),
        start=debut, end=debut + timedelta(minutes=30), project="[DÉMO] Caisse", lead=lead,
    )  # fmt: skip
    NotificationLog.objects.create(kind="confirmation", audience="visitor", recipient=user.email)
    return user


def test_export_des_donnees(client, visiteur):
    client.force_login(visiteur)
    r = client.get(f"{API}/mes-donnees")
    assert r.status_code == 200
    assert r["Content-Disposition"].startswith("attachment")
    data = json.loads(r.content)
    assert data["compte"]["email"] == "ama@exemple.tg"
    assert data["rendez_vous"][0]["projet"] == "[DÉMO] Caisse"
    assert data["demandes"][0]["besoin"] == "[DÉMO] Réservations"
    assert data["conversations_avec_l_assistant"][0]["messages"][0]["texte"].startswith("Bonjour")
    assert "Note interne" not in r.content.decode()


def test_export_exige_une_session(client):
    assert client.get(f"{API}/mes-donnees").status_code == 401


def test_demande_puis_suppression_par_l_administrateur(
    client, visiteur, administrateur, django_capture_on_commit_callbacks
):
    client.force_login(visiteur)
    with django_capture_on_commit_callbacks(execute=True):
        r = client.post(f"{API}/suppression")
    assert r.status_code == 202 and r.json()["nouvelle"] is True
    assert client.post(f"{API}/suppression").json()["nouvelle"] is False  # une seule demande en attente
    assert client.get(f"{API}/suppression").json() is not None
    assert "suppression" in mail.outbox[0].subject and mail.outbox[0].to == ["admin@exemple.tg"]

    demande = DeletionRequest.objects.get()
    client.force_login(administrateur)
    url = f"/admin/accounts/deletionrequest/{demande.pk}/supprimer/"
    page = client.get(url)
    assert page.status_code == 200 and "à venir (1)" in page.content.decode()
    mail.outbox.clear()
    client.post(url)

    assert not User.objects.filter(email="ama@exemple.tg").exists()
    assert (
        not Lead.objects.exists() and not Appointment.objects.exists() and not Conversation.objects.exists()
    )
    assert not NotificationLog.objects.filter(recipient__icontains="ama@").exists()
    demande.refresh_from_db()
    assert demande.status == DeletionRequest.Status.TRAITEE and demande.email == "a***@exemple.tg"
    assert demande.processed_by == administrateur
    sujets = [m.subject for m in mail.outbox]
    assert "[CyrSoftLab] Votre compte est supprimé" in sujets
    assert any("annulé" in s for s in sujets)  # l'équipe est prévenue de l'annulation
    assert LogEntry.objects.filter(change_message__contains="Suppression du compte").exists()


def test_le_commercial_ne_traite_pas_les_suppressions(client_commercial):
    assert client_commercial.get("/admin/accounts/deletionrequest/").status_code == 403
    assert client_commercial.get("/admin/admin/logentry/").status_code == 403


def test_l_equipe_ne_se_supprime_pas_par_le_site(client, administrateur):
    client.force_login(administrateur)
    assert client.post(f"{API}/suppression").status_code == 403


def test_journal_des_actions(client_admin, administrateur):
    r = client_admin.get("/admin/admin/logentry/")
    assert r.status_code == 200


def test_purge_des_prospects_sans_suite(administrateur):
    vieux = timezone.now() - timedelta(days=800)
    perdu = User.objects.create_user(email="perdu@exemple.tg")
    Lead.objects.create(user=perdu, status=Lead.Status.PERDU)
    client_ancien = User.objects.create_user(email="client@exemple.tg")
    Lead.objects.create(user=client_ancien, status=Lead.Status.CLIENT)
    recent = User.objects.create_user(email="recent@exemple.tg")
    Lead.objects.create(user=recent)
    Lead.objects.filter(user__in=[perdu, client_ancien]).update(updated_at=vieux)

    assert purge_stale_leads() == 1
    assert set(User.objects.values_list("email", flat=True)) == {
        "client@exemple.tg", "recent@exemple.tg", "admin@exemple.tg"
    }  # fmt: skip


def test_les_actions_de_l_equipe_sont_journalisees(client_admin, visiteur):
    rdv = Appointment.objects.get()
    client_admin.post(f"/admin/booking/appointment/{rdv.pk}/annuler/")
    entree = LogEntry.objects.get(object_id=str(rdv.pk))
    assert "annulé" in entree.change_message


def test_effacement_des_journaux_limite_a_l_adresse(db):
    from accounts.privacy import _forget_email

    for recipient in [
        "ama@exemple.tg",
        "equipe@exemple.tg, AMA@exemple.tg",
        "tama@exemple.tg",
        "ama@exemple.tgx",
    ]:
        NotificationLog.objects.create(kind="confirmation", audience="visitor", recipient=recipient)
    _forget_email("ama@exemple.tg")
    restants = set(NotificationLog.objects.values_list("recipient", flat=True))
    assert restants == {"[adresse supprimée]", "tama@exemple.tg", "ama@exemple.tgx"}
