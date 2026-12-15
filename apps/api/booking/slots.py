"""
Calcul des créneaux libres.

Créneaux = plages des règles de disponibilité, découpées au pas des règles de réservation, moins :
les exceptions, les rendez-vous actifs, les créneaux bloqués par d'autres visiteurs et les plages
occupées dans Google Agenda ; dans la fenêtre [maintenant + délai minimal, maintenant + période réservable].
"""

import logging
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from django.db.models import Q
from django.utils import timezone

from agenda import google

from .models import (
    Appointment,
    AvailabilityException,
    AvailabilityRule,
    BookingPolicy,
    MeetingFormat,
    SlotHold,
)

logger = logging.getLogger(__name__)

Interval = tuple[datetime, datetime]


@dataclass(frozen=True)
class Slot:
    start: datetime
    end: datetime
    host_id: int


def _overlaps(start: datetime, end: datetime, intervals: list[Interval]) -> bool:
    return any(start < b_end and b_start < end for b_start, b_end in intervals)


def busy_intervals(
    host_ids: list[int],
    start: datetime,
    end: datetime,
    *,
    now: datetime,
    visitor_id: int | None = None,
    exclude_appointment_id: int | None = None,
    with_google: bool = True,
) -> dict[int, list[Interval]]:
    """Plages occupées par membre de l'équipe entre start et end."""
    busy: dict[int, list[Interval]] = defaultdict(list)

    appointments = Appointment.objects.filter(
        host_id__in=host_ids, status__in=Appointment.ACTIVE, start__lt=end, end__gt=start
    )
    if exclude_appointment_id:
        appointments = appointments.exclude(pk=exclude_appointment_id)
    for a in appointments.only("host_id", "start", "end"):
        busy[a.host_id].append((a.start, a.end))

    holds = SlotHold.objects.filter(host_id__in=host_ids, expires_at__gt=now, start__lt=end, end__gt=start)
    if visitor_id:
        holds = holds.exclude(visitor_id=visitor_id)
    for h in holds:
        busy[h.host_id].append((h.start, h.end))

    exceptions = AvailabilityException.objects.filter(
        Q(host_id__in=host_ids) | Q(host__isnull=True), start__lt=end, end__gt=start
    )
    for e in exceptions:
        for host_id in [e.host_id] if e.host_id else host_ids:
            busy[host_id].append((e.start, e.end))

    # L'agenda Google de l'équipe vaut pour chacun de ses membres.
    if with_google and google.is_configured():
        try:
            team_busy = google.busy(start, end)
        except Exception:
            logger.exception("Lecture de Google Agenda impossible : créneaux calculés sans l'agenda.")
            team_busy = []
        for host_id in host_ids:
            busy[host_id].extend(team_busy)
    return busy


def all_free_slots(
    fmt: MeetingFormat,
    first_day: date,
    days: int,
    *,
    now: datetime | None = None,
    visitor_id: int | None = None,
    exclude_appointment_id: int | None = None,
    with_google: bool = True,
) -> list[Slot]:
    """Tous les couples (créneau, membre) libres, jours exprimés dans le fuseau de l'équipe."""
    now = now or timezone.now()
    policy = BookingPolicy.current()
    tz = ZoneInfo(policy.timezone)
    earliest = now + timedelta(hours=policy.min_notice_hours)
    latest = now + timedelta(days=policy.horizon_days)
    window_start = max(datetime.combine(first_day, datetime.min.time(), tz), earliest)
    window_end = min(datetime.combine(first_day + timedelta(days=days), datetime.min.time(), tz), latest)
    if window_start >= window_end or not fmt.active:
        return []

    rules = list(
        AvailabilityRule.objects.filter(formats=fmt, host__is_active=True).order_by("host_id", "start_time")
    )
    if not rules:
        return []
    host_ids = sorted({r.host_id for r in rules})
    busy = busy_intervals(
        host_ids,
        window_start,
        window_end + fmt.duration,
        now=now,
        visitor_id=visitor_id,
        exclude_appointment_id=exclude_appointment_id,
        with_google=with_google,
    )

    step = timedelta(minutes=policy.slot_step_minutes)
    slots: list[Slot] = []
    for offset in range(days):
        day = first_day + timedelta(days=offset)
        for rule in rules:
            if rule.weekday != day.weekday():
                continue
            t = datetime.combine(day, rule.start_time, tz)
            rule_end = datetime.combine(day, rule.end_time, tz)
            while t + fmt.duration <= rule_end:
                end = t + fmt.duration
                if window_start <= t < window_end and not _overlaps(t, end, busy[rule.host_id]):
                    slots.append(Slot(t.astimezone(UTC), end.astimezone(UTC), rule.host_id))
                t += step
    return sorted(slots, key=lambda s: (s.start, s.host_id))


def free_slots(fmt: MeetingFormat, first_day: date, days: int, **kwargs) -> list[Slot]:
    """Créneaux proposés au visiteur : un par horaire, quel que soit le nombre de membres libres."""
    seen: set[datetime] = set()
    result = []
    for slot in all_free_slots(fmt, first_day, days, **kwargs):
        if slot.start not in seen:
            seen.add(slot.start)
            result.append(slot)
    return result


def hosts_free_at(fmt: MeetingFormat, start: datetime, **kwargs) -> list[int]:
    """Membres de l'équipe libres pour ce format à cet horaire exact."""
    policy = BookingPolicy.current()
    day = start.astimezone(ZoneInfo(policy.timezone)).date()
    return [s.host_id for s in all_free_slots(fmt, day, 1, **kwargs) if s.start == start]
