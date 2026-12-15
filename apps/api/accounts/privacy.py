"""
Droits du visiteur sur ses données : export (téléchargement JSON) et suppression du compte.

La suppression retire le compte et tout ce qui en dépend (prospects, plans, notes, rendez-vous, codes,
authentification), les conversations de l'assistant liées à ses prospects, et efface son adresse des
journaux d'envoi. Les rendez-vous encore actifs sont d'abord retirés de Google Agenda et l'équipe est
prévenue de leur annulation.
"""

from __future__ import annotations

import logging
import re

from django.db import transaction
from django.utils import timezone

from .models import DeletionRequest, User

logger = logging.getLogger(__name__)


def _forget_email(email: str) -> None:
    """L'adresse disparaît des journaux d'envoi ; la trace de l'envoi reste."""
    from notifications.models import NotificationLog

    # Adresse seule ou dans une liste « a, b » : jamais une autre adresse qui la contiendrait.
    seule = rf"(^|,\s*){re.escape(email)}(\s*,|$)"
    NotificationLog.objects.filter(recipient__iregex=seule).update(recipient="[adresse supprimée]")


def mask(email: str) -> str:
    name, _, domain = email.partition("@")
    return f"{name[:1]}***@{domain}" if domain else "***"


def _dt(value) -> str | None:
    return value.isoformat() if value else None


def export(user: User) -> dict:
    """Données du visiteur, lisibles telles quelles. Les notes internes de l'équipe n'y figurent pas."""
    from assistant.models import Conversation

    leads = list(user.leads.select_related("plan").order_by("created_at"))
    conversations = (
        Conversation.objects.filter(lead__in=leads).prefetch_related("messages").order_by("created_at")
    )
    return {
        "export_du": timezone.now().isoformat(),
        "compte": {
            "email": user.email,
            "prenom": user.first_name,
            "nom": user.last_name,
            "entreprise": user.company,
            "telephone": user.phone,
            "inscrit_le": _dt(user.date_joined),
            "derniere_connexion": _dt(user.last_login),
        },
        "rendez_vous": [
            {
                "debut": _dt(a.start),
                "fin": _dt(a.end),
                "format": a.format.name,
                "statut": a.get_status_display(),
                "projet": a.project,
                "telephone": a.phone,
                "motif_d_annulation": a.cancel_reason,
                "cree_le": _dt(a.created_at),
            }
            for a in user.appointments.select_related("format").order_by("start")
        ],
        "demandes": [
            {
                "besoin": lead.need,
                "origine": lead.get_source_display(),
                "statut": lead.get_status_display(),
                "plan": {"secteur": lead.plan.sector, "outils": lead.plan.tools} if lead.plan else None,
                "creee_le": _dt(lead.created_at),
            }
            for lead in leads
        ],
        "conversations_avec_l_assistant": [
            {
                "ouverte_le": _dt(c.created_at),
                "messages": [
                    {"de": m.get_role_display(), "texte": m.text, "le": _dt(m.created_at)}
                    for m in c.messages.all()
                ],
            }
            for c in conversations
        ],
    }


def request_deletion(user: User) -> tuple[DeletionRequest, bool]:
    """Enregistre la demande (une seule en attente par compte) et prévient l'équipe."""
    from .tasks import notify_deletion_request

    existing = DeletionRequest.objects.filter(user=user, status=DeletionRequest.Status.EN_ATTENTE).first()
    if existing:
        return existing, False
    with transaction.atomic():
        demande = DeletionRequest.objects.create(user=user, email=user.email)
        transaction.on_commit(lambda: notify_deletion_request.delay(demande.pk))
    return demande, True


def erase(demande: DeletionRequest, by: User | None) -> str | None:
    """
    Supprime le compte de la demande et renvoie l'adresse supprimée (None si rien à faire).
    À lancer hors requête web : tâche Celery `erase_account`.
    """
    from assistant.models import Conversation
    from booking.models import Appointment
    from notifications import emails
    from notifications.models import NotificationLog
    from notifications.tasks import _sync_google

    user = demande.user
    if user is None or demande.status != DeletionRequest.Status.EN_ATTENTE:
        return None
    if user.is_staff:
        raise ValueError("Un membre de l'équipe ne se supprime pas par cette demande.")
    email = user.email

    # Rendez-vous à venir : retirés de l'agenda et l'équipe est prévenue.
    # Le visiteur, lui, reçoit seulement la confirmation finale.
    active = Appointment.objects.filter(
        visitor=user, status__in=Appointment.ACTIVE, start__gt=timezone.now()
    ).select_related("visitor", "host", "format")
    for appointment in active:
        appointment.status = Appointment.Status.ANNULE
        appointment.cancel_reason = "Compte supprimé à la demande du visiteur."
        appointment.sequence += 1
        appointment.save()
        _sync_google(appointment, "cancelled")
        try:
            emails.build(appointment, NotificationLog.Kind.EQUIPE, "team", "cancelled").send()
        except Exception:
            logger.exception(
                "Suppression : alerte d'annulation non envoyée (rendez-vous %s).", appointment.pk
            )

    with transaction.atomic():
        Conversation.objects.filter(lead__user=user).delete()
        _forget_email(email)
        user.delete()
        demande.user = None
        demande.status = DeletionRequest.Status.TRAITEE
        demande.email = mask(email)
        demande.processed_at = timezone.now()
        demande.processed_by = by
        demande.save()
    return email


def purge_stale_leads(now=None, months: int = 24) -> int:
    """
    Prospects sans suite : perdus, ou ouverts sans aucune modification depuis 24 mois, et sans rendez-vous à
    venir. Le compte part aussi s'il ne lui reste rien (ni autre prospect, ni rendez-vous récent).
    """
    from datetime import timedelta

    from django.db.models import Q

    from assistant.models import Conversation
    from booking.models import Appointment
    from leads.models import Lead

    now = now or timezone.now()
    limit = now - timedelta(days=30 * months)
    stale = Lead.objects.filter(updated_at__lt=limit).exclude(status=Lead.Status.CLIENT)
    stale = stale.exclude(appointments__start__gte=limit)
    leads = list(stale.select_related("user"))
    count = 0
    for lead in leads:
        with transaction.atomic():
            user = lead.user
            Conversation.objects.filter(lead=lead).delete()
            lead.delete()
            count += 1
            keep = (
                user.is_staff
                or user.leads.exists()
                or Appointment.objects.filter(Q(visitor=user) & Q(start__gte=limit)).exists()
            )
            if not keep:
                _forget_email(user.email)
                user.delete()
    return count
