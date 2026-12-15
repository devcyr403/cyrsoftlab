"""Blocage, réservation, report et annulation. Toute écriture se fait sous verrou du membre de l'équipe."""

from __future__ import annotations

from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone

from analytics.models import Event
from leads.models import Activity, Lead, Plan

from . import slots
from .models import Appointment, BookingPolicy, MeetingFormat, SlotHold

User = get_user_model()


class SlotUnavailable(Exception):
    """Le créneau n'est plus libre."""


class ChangeNotAllowed(Exception):
    """Modification ou annulation impossible (rendez-vous passé, annulé ou trop proche)."""


def _lock_host(host_id: int) -> None:
    # Sérialise les écritures d'un même membre : deux confirmations simultanées passent l'une après l'autre.
    User.objects.select_for_update().filter(pk=host_id).first()


def _still_free(
    host_id: int, start: datetime, end: datetime, *, now, visitor_id, exclude_appointment_id=None
) -> bool:
    busy = slots.busy_intervals(
        [host_id],
        start,
        end,
        now=now,
        visitor_id=visitor_id,
        exclude_appointment_id=exclude_appointment_id,
        with_google=False,  # déjà vérifié au calcul du créneau ; pas d'appel réseau sous verrou
    )
    return not slots._overlaps(start, end, busy[host_id])


def _pick_host(
    fmt, start, *, now, visitor_id, exclude_appointment_id=None, preferred: int | None = None
) -> int:
    candidates = slots.hosts_free_at(
        fmt, start, now=now, visitor_id=visitor_id, exclude_appointment_id=exclude_appointment_id
    )
    if preferred in candidates:
        return preferred
    if not candidates:
        raise SlotUnavailable
    return candidates[0]


@transaction.atomic
def hold_slot(visitor, fmt: MeetingFormat, start: datetime, *, now: datetime | None = None) -> SlotHold:
    now = now or timezone.now()
    host_id = _pick_host(fmt, start, now=now, visitor_id=visitor.pk)
    _lock_host(host_id)
    end = start + fmt.duration
    if not _still_free(host_id, start, end, now=now, visitor_id=visitor.pk):
        raise SlotUnavailable
    SlotHold.objects.filter(visitor=visitor).delete()
    minutes = BookingPolicy.current().hold_minutes
    return SlotHold.objects.create(
        host_id=host_id, visitor=visitor, start=start, end=end, expires_at=now + timedelta(minutes=minutes)
    )


def book(
    visitor,
    fmt: MeetingFormat,
    start: datetime,
    *,
    project: str = "",
    phone: str = "",
    plan: dict | None = None,
    now: datetime | None = None,
    booked_by=None,
) -> Appointment:
    now = now or timezone.now()
    held = SlotHold.objects.filter(visitor=visitor, start=start, expires_at__gt=now).values_list(
        "host_id", flat=True
    )
    host_id = _pick_host(fmt, start, now=now, visitor_id=visitor.pk, preferred=next(iter(held), None))
    end = start + fmt.duration
    try:
        with transaction.atomic():
            _lock_host(host_id)
            if not _still_free(host_id, start, end, now=now, visitor_id=visitor.pk):
                raise SlotUnavailable
            plan_obj = (
                Plan.objects.create(user=visitor, sector=plan["sector"], tools=plan.get("tools", []))
                if plan
                else None
            )
            # Prospect déjà ouvert par l'assistant : le rendez-vous s'y rattache, avec son résumé.
            lead = Lead.objects.filter(
                user=visitor, source=Lead.Source.ASSISTANT, status__in=Lead.OPEN, appointments__isnull=True
            ).first()
            if lead is not None:
                lead.status = Lead.Status.RDV_FIXE
                lead.need = f"{lead.need}\n\n{project}".strip() if project else lead.need
                lead.plan = lead.plan or plan_obj
                lead.save(update_fields=["status", "need", "plan", "updated_at"])
            else:
                lead = Lead.objects.create(
                    user=visitor,
                    need=project,
                    plan=plan_obj,
                    source=Lead.Source.RESERVATION,
                    status=Lead.Status.RDV_FIXE,
                )
            appointment = Appointment.objects.create(
                visitor=visitor,
                host_id=host_id,
                format=fmt,
                start=start,
                end=end,
                status=Appointment.Status.DEMANDE
                if fmt.requires_confirmation
                else Appointment.Status.CONFIRME,
                project=project,
                phone=phone,
                lead=lead,
            )
            SlotHold.objects.filter(visitor=visitor).delete()
            Activity.objects.create(
                lead=lead, kind=Activity.Kind.RENDEZ_VOUS, summary=f"{fmt.name} réservé", author=booked_by
            )
            Event.objects.create(name=Event.Name.RESERVATION, detail=fmt.code)
            if phone and not visitor.phone:
                visitor.phone = phone
                visitor.save(update_fields=["phone"])
            _after_commit(appointment, "created")
    except IntegrityError as exc:
        # Contrainte d'exclusion : un autre rendez-vous a pris la place entre-temps.
        raise SlotUnavailable from exc
    return appointment


def can_change(appointment: Appointment, now: datetime | None = None) -> bool:
    now = now or timezone.now()
    limit = timedelta(hours=BookingPolicy.current().change_limit_hours)
    return appointment.is_active and appointment.start - now >= limit


def reschedule(
    appointment: Appointment, start: datetime, *, now: datetime | None = None, by_team: bool = False
) -> Appointment:
    """Déplace un rendez-vous. L'équipe n'est pas tenue par la limite de modification du visiteur."""
    now = now or timezone.now()
    allowed = appointment.is_active if by_team else can_change(appointment, now)
    if not allowed:
        raise ChangeNotAllowed
    fmt = appointment.format
    host_id = _pick_host(
        fmt,
        start,
        now=now,
        visitor_id=appointment.visitor_id,
        exclude_appointment_id=appointment.pk,
        preferred=appointment.host_id,
    )
    end = start + fmt.duration
    try:
        with transaction.atomic():
            _lock_host(host_id)
            if not _still_free(
                host_id,
                start,
                end,
                now=now,
                visitor_id=appointment.visitor_id,
                exclude_appointment_id=appointment.pk,
            ):
                raise SlotUnavailable
            appointment.host_id = host_id
            appointment.start, appointment.end = start, end
            appointment.status = (
                Appointment.Status.DEMANDE if fmt.requires_confirmation else Appointment.Status.REPORTE
            )
            appointment.sequence += 1
            appointment.save()
            SlotHold.objects.filter(visitor_id=appointment.visitor_id).delete()
            _after_commit(appointment, "rescheduled")
    except IntegrityError as exc:
        raise SlotUnavailable from exc
    return appointment


@transaction.atomic
def cancel(appointment: Appointment, *, reason: str = "", by_team: bool = False, now=None) -> Appointment:
    if not by_team and not can_change(appointment, now):
        raise ChangeNotAllowed
    if not appointment.is_active:
        raise ChangeNotAllowed
    appointment.status = Appointment.Status.ANNULE
    appointment.cancel_reason = reason[:300]
    appointment.sequence += 1
    appointment.save()
    _after_commit(appointment, "cancelled")
    return appointment


@transaction.atomic
def confirm(appointment: Appointment) -> Appointment:
    """Confirmation par l'équipe d'un rendez-vous « demandé » (rencontre)."""
    if appointment.status != Appointment.Status.DEMANDE:
        raise ChangeNotAllowed
    appointment.status = Appointment.Status.CONFIRME
    appointment.save(update_fields=["status", "updated_at"])
    _after_commit(appointment, "confirmed")
    return appointment


def _after_commit(appointment: Appointment, event: str) -> None:
    from notifications.tasks import appointment_changed

    transaction.on_commit(lambda: appointment_changed.delay(appointment.pk, event))
