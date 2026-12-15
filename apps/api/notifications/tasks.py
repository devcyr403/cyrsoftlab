"""Tâches Celery des rendez-vous : synchronisation de Google Agenda puis e-mails (avec reprises)."""

import logging

from celery import shared_task
from django.utils import timezone

from .models import NotificationLog

logger = logging.getLogger(__name__)

# Type d'e-mail au visiteur selon l'événement et le statut du rendez-vous.
VISITOR_KIND = {
    "created": lambda a: (
        NotificationLog.Kind.DEMANDE if a.status == "demande" else NotificationLog.Kind.CONFIRMATION
    ),
    "confirmed": lambda a: NotificationLog.Kind.CONFIRMATION,
    "rescheduled": lambda a: NotificationLog.Kind.MODIFICATION,
    "cancelled": lambda a: NotificationLog.Kind.ANNULATION,
}


def _sync_google(appointment, event: str) -> None:
    """Crée, déplace ou supprime l'événement Google. Une erreur est journalisée sans bloquer les e-mails."""
    from agenda import google

    if not google.is_configured():
        return
    try:
        if event == "cancelled":
            if appointment.google_event_id:
                google.delete_event(appointment)
        elif appointment.status == "demande":
            return  # la rencontre n'entre dans l'agenda qu'une fois confirmée
        elif appointment.google_event_id:
            google.update_event(appointment)
        else:
            event_id, meet_url = google.create_event(appointment)
            appointment.google_event_id = event_id
            appointment.meet_url = meet_url or appointment.meet_url
            appointment.save(update_fields=["google_event_id", "meet_url", "updated_at"])
    except Exception:
        logger.exception("Google Agenda : échec pour le rendez-vous %s (%s).", appointment.pk, event)


@shared_task
def appointment_changed(appointment_id: int, event: str) -> None:
    from booking.models import Appointment

    from . import emails

    appointment = Appointment.objects.select_related("visitor", "host", "format").get(pk=appointment_id)
    _sync_google(appointment, event)
    jobs = [(VISITOR_KIND[event](appointment), "visitor")]
    jobs.append((NotificationLog.Kind.EQUIPE, "team"))
    for kind, audience in jobs:
        if audience == "visitor":
            recipients = [appointment.visitor.email]
        else:
            recipients = emails.team_recipients(appointment)
        log = NotificationLog.objects.create(
            kind=kind,
            event=event,
            audience=audience,
            recipient=", ".join(recipients)[:254],
            appointment=appointment,
        )
        send_notification.delay(log.pk)


@shared_task(bind=True, max_retries=5, default_retry_delay=60)
def send_notification(self, log_id: int) -> None:
    from . import emails

    log = NotificationLog.objects.select_related(
        "appointment__visitor", "appointment__host", "appointment__format", "conversation__lead__user"
    ).get(pk=log_id)
    try:
        if log.kind == NotificationLog.Kind.ASSISTANT:
            message = emails.build_assistant(log.conversation, log.event)
            log.recipient = ", ".join(message.to)[:254]
        else:
            message = emails.build(log.appointment, log.kind, log.audience, log.event)
        log.subject = message.subject
        message.send()
    except Exception as exc:
        log.status = NotificationLog.Status.ECHEC
        log.error = repr(exc)[:2000]
        log.save(update_fields=["status", "error", "subject", "recipient"])
        # Nouvel essai : 1, 2, 4, 8 puis 16 minutes.
        raise self.retry(exc=exc, countdown=60 * 2**self.request.retries) from exc
    log.status = NotificationLog.Status.ENVOYE
    log.error = ""
    log.sent_at = timezone.now()
    log.save(update_fields=["status", "error", "subject", "recipient", "sent_at"])


@shared_task
def purge_unverified_accounts() -> int:
    """Supprime les comptes visiteurs jamais validés (code non saisi), vieux de 24 h et sans rendez-vous."""
    from datetime import timedelta

    from allauth.account.models import EmailAddress
    from django.contrib.auth import get_user_model

    User = get_user_model()
    limit = timezone.now() - timedelta(hours=24)
    verified = EmailAddress.objects.filter(verified=True).values("user_id")
    # Un compte lié à un prospect (laissé à l'assistant par exemple) est gardé : l'équipe doit le recontacter.
    stale = User.objects.filter(
        is_staff=False, date_joined__lt=limit, appointments__isnull=True, leads__isnull=True
    ).exclude(pk__in=verified)
    count, _ = stale.delete()
    return count


@shared_task
def send_reminders(now=None) -> int:
    """
    Rappels par e-mail des rendez-vous actifs : la veille (24 h avant) et une heure avant, délais réglables.
    Tourne toutes les 5 minutes. Un rappel par délai et par version du rendez-vous (un report en relance un).
    Pas de rappel pour un rendez-vous pris après l'heure du rappel, ni pour un rendez-vous non confirmé.
    """
    from datetime import timedelta

    from booking.models import Appointment, BookingPolicy

    now = now or timezone.now()
    policy = BookingPolicy.current()
    delays = [
        (NotificationLog.Kind.RAPPEL_VEILLE, timedelta(hours=policy.reminder_long_hours)),
        (NotificationLog.Kind.RAPPEL_HEURE, timedelta(minutes=policy.reminder_short_minutes)),
    ]
    shortest = min((d for _, d in delays if d), default=None)
    sent = 0
    for kind, delay in delays:
        if not delay:
            continue
        due = Appointment.objects.filter(
            status__in=[Appointment.Status.CONFIRME, Appointment.Status.REPORTE],
            start__gt=now,
            start__lte=now + delay,
        ).select_related("visitor")
        if delay != shortest:
            # Le rappel le plus proche est déjà dû (report tardif, tâche en retard) : un seul e-mail.
            due = due.exclude(start__lte=now + shortest)
        for appointment in due:
            if appointment.created_at > appointment.start - delay:
                continue  # réservé après l'heure du rappel : la confirmation suffit
            version = f"v{appointment.sequence}"
            if NotificationLog.objects.filter(appointment=appointment, kind=kind, event=version).exists():
                continue
            log = NotificationLog.objects.create(
                kind=kind, event=version, audience="visitor", recipient=appointment.visitor.email,
                appointment=appointment,
            )  # fmt: skip
            send_notification.delay(log.pk)
            sent += 1
    return sent
