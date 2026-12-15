"""Tâches de l'assistant : résumés pour l'équipe, conversations inactives, purge, alerte de plafond."""

from __future__ import annotations

import logging
from datetime import timedelta

from celery import shared_task
from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)

IDLE_MINUTES = 30
RETENTION_DAYS = 365


def transcript(conversation) -> str:
    lines = []
    for m in conversation.messages.all():
        who = "Visiteur" if m.role == "visiteur" else "Assistant"
        extra = "".join(f" [{c.get('title', c.get('type'))}]" for c in m.cards if c.get("type") != "choix")
        lines.append(f"{who} : {m.text}{extra}")
    return "\n".join(lines)


@shared_task
def summarize(conversation_id: int, reason: str = "inactivite") -> None:
    """Rédige le résumé, l'ajoute à la fiche prospect et l'envoie à l'équipe (une fois par conversation)."""
    from leads.models import Note
    from notifications.models import NotificationLog
    from notifications.tasks import send_notification

    from . import guide, llm
    from .models import Conversation

    with transaction.atomic():
        conversation = Conversation.objects.select_for_update().filter(pk=conversation_id).first()
        if conversation is None or conversation.summary_sent_at:
            return
        try:
            if conversation.mode == Conversation.Mode.IA:
                summary = llm.summarize(conversation, transcript(conversation))
            else:
                summary = guide.summary(conversation)
        except llm.Unavailable:
            summary = guide.summary(conversation) if conversation.guide_state else ""
            summary = summary or "Résumé indisponible : lire la conversation dans l'admin."
        conversation.summary = summary
        conversation.summary_sent_at = timezone.now()
        conversation.save()
        if conversation.lead_id:
            Note.objects.create(lead_id=conversation.lead_id, text=f"Résumé de l'assistant : {summary}")
        log = NotificationLog.objects.create(
            kind=NotificationLog.Kind.ASSISTANT,
            event=reason[:20],
            audience="team",
            recipient="",
            conversation=conversation,
        )
    send_notification.delay(log.pk)


@shared_task
def summarize_idle() -> int:
    """Conversations sans message depuis 30 minutes : résumé envoyé si le visiteur a vraiment échangé."""
    from django.db.models import Q

    from .models import Conversation

    limit = timezone.now() - timedelta(minutes=IDLE_MINUTES)
    ids = list(
        Conversation.objects.filter(updated_at__lt=limit, summary_sent_at__isnull=True)
        .filter(Q(visitor_messages__gte=2) | Q(lead__isnull=False) | Q(handoff=True))
        .values_list("pk", flat=True)[:50]
    )
    for pk in ids:
        summarize.delay(pk)
    return len(ids)


@shared_task
def purge_conversations() -> int:
    """Conversations de plus de 12 mois supprimées (fil, résumé, échanges avec le modèle)."""
    from .models import Conversation

    count, _ = Conversation.objects.filter(
        created_at__lt=timezone.now() - timedelta(days=RETENTION_DAYS)
    ).delete()
    return count


@shared_task
def budget_alert() -> None:
    from notifications.models import NotificationLog
    from notifications.tasks import send_notification

    log = NotificationLog.objects.create(
        kind=NotificationLog.Kind.ASSISTANT, event="plafond", audience="team", recipient=""
    )
    send_notification.delay(log.pk)
