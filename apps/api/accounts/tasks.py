"""Tâches des comptes : demandes de suppression (alerte à l'équipe, suppression, confirmation au visiteur)."""

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail


def _send(subject: str, body: str, to: list[str]) -> None:
    if to:
        send_mail(f"[CyrSoftLab] {subject}", body, settings.DEFAULT_FROM_EMAIL or None, to)


@shared_task
def notify_deletion_request(request_id: int) -> None:
    from notifications.emails import staff_recipients

    from .models import DeletionRequest

    demande = DeletionRequest.objects.filter(pk=request_id).first()
    if demande is None:
        return
    url = f"{settings.SITE_URL.rstrip('/')}/admin/accounts/deletionrequest/{demande.pk}/change/"
    _send(
        "Demande de suppression d'un compte",
        f"{demande.email} demande la suppression de son compte et de ses données.\n\n"
        f"Traiter la demande dans le tableau de bord : {url}\n",
        staff_recipients(),
    )


@shared_task
def erase_account(request_id: int, by_id: int | None = None) -> None:
    from .models import DeletionRequest, User
    from .privacy import erase

    demande = DeletionRequest.objects.select_related("user").filter(pk=request_id).first()
    if demande is None:
        return
    email = erase(demande, User.objects.filter(pk=by_id).first() if by_id else None)
    if email:
        _send(
            "Votre compte est supprimé",
            "Bonjour,\n\nVotre compte CyrSoftLab et les données qui s'y rattachent (demandes, rendez-vous, "
            "conversations avec l'assistant) sont supprimés. Vos rendez-vous à venir sont annulés.\n\n"
            "Ce message est le dernier que vous recevez de notre part à cette adresse.\n\nCyrSoftLab\n",
            [email],
        )


@shared_task
def purge_stale_leads() -> int:
    from .privacy import purge_stale_leads as purge

    return purge()
