"""
Données du tableau de bord : indicateurs, semaine, prospects à traiter, parcours de conversion.
Chaque fonction prend `now` en paramètre pour être testée à date fixe.
Jours et heures dans le fuseau de l'équipe.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from django.db.models import Count, Q
from django.urls import reverse
from django.utils import timezone

from analytics.models import Event
from booking.models import Appointment, BookingPolicy
from leads.models import Lead

JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
JOURS_COURTS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."]
MOIS = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
]  # fmt: skip
MOIS_COURTS = [
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
]
SECTEURS = {"restaurant": "Restaurant", "boutique": "Boutique", "events": "Événementiel"}
FORMATS_COURTS = {
    "visio": "Visio",
    "whatsapp": "WhatsApp",
    "telephone": "Téléphone",
    "rencontre": "Rencontre",
}
# Pages solutions du site (apps/web/lib/content/solutions.ts).
SOLUTIONS = {
    "restauration": "Commande et paiement",
    "evenementiel": "Billets en un scan",
    "commerce": "Boutique ouverte la nuit",
    "services": "Rendez-vous sans appels",
}
SHOWN = (*Appointment.ACTIVE, Appointment.Status.HONORE, Appointment.Status.ABSENT)
DEMO_DOMAIN = "@exemple.tg"
DEMO_PREFIX = "demo-"


def team_tz() -> ZoneInfo:
    return ZoneInfo(BookingPolicy.current().timezone)


def nombre(n: int) -> str:
    """1240 -> « 1 240 » (espace fine insécable)."""
    return f"{n:,}".replace(",", " ")


def pourcent(part: int, total: int) -> str:
    if not total:
        return "–"
    value = 100 * part / total
    return f"{value:.1f} %".replace(".", ",") if value < 10 else f"{round(value)} %"


def zone_label(tz: ZoneInfo, at: datetime) -> str:
    offset = at.astimezone(tz).utcoffset() or timedelta(0)
    hours = int(offset.total_seconds() // 3600)
    city = {"Africa/Lome": "Lomé"}.get(tz.key, tz.key.split("/")[-1].replace("_", " "))
    return f"{city} (GMT)" if hours == 0 else f"{city} (GMT{hours:+d})"


def short_name(user) -> str:
    """« Awa Koffi » -> « Awa K. » ; sans nom, la partie avant @ de l'adresse."""
    first, last = (user.first_name or "").strip(), (user.last_name or "").strip()
    if first and last.startswith("["):
        # Étiquette comme [DÉMO] : gardée entière, jamais réduite à une initiale.
        return f"{first} {last}"
    if first and last:
        return f"{first} {last[0]}."
    return first or user.email.split("@")[0]


def lead_label(lead: Lead | None, user) -> str:
    sector = SECTEURS.get(lead.sector, "") if lead else ""
    return f"{short_name(user)} · {sector}" if sector else short_name(user)


def is_demo_email(email: str) -> bool:
    return email.startswith(DEMO_PREFIX) and email.endswith(DEMO_DOMAIN)


def has_demo_data() -> bool:
    from django.contrib.auth import get_user_model

    return (
        get_user_model().objects.filter(email__startswith=DEMO_PREFIX, email__endswith=DEMO_DOMAIN).exists()
    )


def relative(at: datetime, now: datetime, tz: ZoneInfo) -> str:
    delta = now - at
    if delta < timedelta(minutes=1):
        return "à l'instant"
    if delta < timedelta(hours=1):
        return f"il y a {int(delta.total_seconds() // 60)} min"
    day = at.astimezone(tz).date()
    today = now.astimezone(tz).date()
    if day == today:
        return f"il y a {int(delta.total_seconds() // 3600)} h"
    if day == today - timedelta(days=1):
        return "hier"
    return f"{day.day} {MOIS[day.month - 1]}"


def week_start(now: datetime, tz: ZoneInfo) -> date:
    """Lundi de la semaine affichée ; le week-end, la semaine suivante."""
    today = now.astimezone(tz).date()
    monday = today - timedelta(days=today.weekday())
    return monday + timedelta(days=7) if today.weekday() >= 5 else monday


# ---------- Semaine ----------


@dataclass
class WeekItem:
    time: str
    fmt: str
    who: str
    status: str
    status_label: str
    url: str
    hot: bool = False


@dataclass
class WeekDay:
    label: str
    long_label: str
    today: bool
    items: list[WeekItem] = field(default_factory=list)


def week(monday: date, now: datetime, *, days: int = 5, host_id: int | None = None) -> list[WeekDay]:
    tz = team_tz()
    start = datetime.combine(monday, datetime.min.time(), tz)
    end = start + timedelta(days=days)
    qs = (
        Appointment.objects.filter(start__gte=start, start__lt=end, status__in=SHOWN)
        .select_related("visitor", "format", "lead__plan")
        .order_by("start")
    )
    if host_id:
        qs = qs.filter(host_id=host_id)
    today = now.astimezone(tz).date()
    result = [
        WeekDay(
            label=f"{JOURS_COURTS[d.weekday()]} {d.day}",
            long_label=f"{JOURS[d.weekday()].capitalize()} {d.day} {MOIS[d.month - 1]}",
            today=d == today,
        )
        for d in (monday + timedelta(days=i) for i in range(days))
    ]
    next_one = qs.filter(start__gte=now, status__in=Appointment.ACTIVE).first()
    for a in qs:
        local = a.start.astimezone(tz)
        who = lead_label(a.lead, a.visitor)
        if a.status == Appointment.Status.DEMANDE:
            who = f"{who} · à confirmer"
        result[(local.date() - monday).days].items.append(
            WeekItem(
                time=f"{local:%H:%M}",
                fmt=FORMATS_COURTS.get(a.format.code, a.format.name),
                who=who,
                status=a.status,
                status_label=a.get_status_display(),
                url=reverse("admin:booking_appointment_change", args=[a.pk]),
                hot=next_one is not None and a.pk == next_one.pk,
            )
        )
    return result


# ---------- Prospects ----------


def todo(now: datetime, limit: int = 5) -> list[Lead]:
    """Prospects nouveaux ou à rappeler, et ceux dont la prochaine action est échue."""
    tz = team_tz()
    end_of_day = datetime.combine(now.astimezone(tz).date() + timedelta(days=1), datetime.min.time(), tz)
    qs = (
        Lead.objects.filter(
            Q(status__in=[Lead.Status.NOUVEAU, Lead.Status.A_RAPPELER])
            | Q(status__in=Lead.OPEN, next_action_at__lt=end_of_day)
        )
        .select_related("user", "plan")
        .order_by("next_action_at", "-created_at")
    )
    return list(qs[:limit])


def next_step(lead: Lead, now: datetime) -> str:
    """Prochaine action affichée : celle saisie par l'équipe, sinon le prochain rendez-vous."""
    tz = team_tz()
    if lead.next_action:
        if lead.next_action_at:
            day = lead.next_action_at.astimezone(tz).date()
            today = now.astimezone(tz).date()
            when = "aujourd'hui" if day == today else f"{JOURS_COURTS[day.weekday()].lower()} {day.day}"
            return f"{lead.next_action} ({when})"
        return lead.next_action
    a = (
        Appointment.objects.filter(lead=lead, start__gte=now, status__in=Appointment.ACTIVE)
        .select_related("format")
        .order_by("start")
        .first()
    )
    if a:
        local = a.start.astimezone(tz)
        fmt = FORMATS_COURTS.get(a.format.code, a.format.name)
        return f"{fmt} {JOURS_COURTS[local.weekday()].lower()} {local:%H:%M}"
    return ""


# ---------- Statistiques ----------


def funnel(since: datetime) -> list[dict]:
    counts = dict(
        Event.objects.filter(created_at__gte=since).values_list("name").annotate(n=Count("id")).order_by()
    )
    steps = [
        ("Visites", counts.get(Event.Name.VISITE, 0)),
        ("Établi utilisé", counts.get(Event.Name.ETABLI, 0)),
        ("Assistant ouvert", counts.get(Event.Name.ASSISTANT, 0)),
        ("Réservation commencée", counts.get(Event.Name.RESERVATION_DEBUT, 0)),
        ("Rendez-vous réservés", counts.get(Event.Name.RESERVATION, 0)),
    ]
    top = steps[0][1] or max((n for _, n in steps), default=0)
    return [
        {"label": label, "n": nombre(n), "width": f"{min(100, 100 * n / top):.1f}%" if top else "0%"}
        for label, n in steps
    ]


def services(since: datetime, limit: int = 4) -> list[dict]:
    rows = (
        Event.objects.filter(name=Event.Name.SOLUTION, created_at__gte=since)
        .values("detail")
        .annotate(n=Count("id"))
        .order_by("-n", "detail")[:limit]
    )
    return [
        {"label": SOLUTIONS.get(r["detail"], r["detail"]), "n": nombre(r["n"]), "count": r["n"]} for r in rows
    ]


def kpis(now: datetime) -> list[dict]:
    tz = team_tz()
    week_ago, two_weeks_ago = now - timedelta(days=7), now - timedelta(days=14)
    visits = Event.objects.filter(name=Event.Name.VISITE, created_at__gte=week_ago).count()
    visits_before = Event.objects.filter(
        name=Event.Name.VISITE, created_at__gte=two_weeks_ago, created_at__lt=week_ago
    ).count()
    if visits_before:
        change = round(100 * (visits - visits_before) / visits_before)
        visits_trend = f"{change:+d} % sur la semaine"
    else:
        visits_trend = "Première semaine mesurée" if visits else "Aucune visite mesurée"

    monday = week_start(now, tz)
    week_from = datetime.combine(monday, datetime.min.time(), tz)
    week_to = week_from + timedelta(days=7)
    leads_open = Lead.objects.filter(status__in=Lead.OPEN).count()
    leads_new = Lead.objects.filter(status__in=Lead.OPEN, created_at__gte=week_from).count()

    rdv = Appointment.objects.filter(start__gte=week_from, start__lt=week_to, status__in=SHOWN)
    confirmed = rdv.filter(status__in=[Appointment.Status.CONFIRME, Appointment.Status.REPORTE]).count()
    booked = Event.objects.filter(name=Event.Name.RESERVATION, created_at__gte=week_ago).count()
    return [
        {"label": "Visites · 7 j", "value": nombre(visits), "trend": visits_trend},
        {"label": "Prospects", "value": nombre(leads_open), "trend": f"+{leads_new} cette semaine"},
        {"label": "Rendez-vous", "value": nombre(rdv.count()), "trend": f"{confirmed} confirmés"},
        {"label": "Conversion", "value": pourcent(booked, visits), "trend": "Visite → rendez-vous"},
    ]


def overview(now: datetime | None = None) -> dict:
    now = now or timezone.now()
    tz = team_tz()
    local = now.astimezone(tz)
    today_start = datetime.combine(local.date(), datetime.min.time(), tz)
    today_count = Appointment.objects.filter(
        start__gte=today_start, start__lt=today_start + timedelta(days=1), status__in=Appointment.ACTIVE
    ).count()
    to_call = Lead.objects.filter(status=Lead.Status.A_RAPPELER).count()
    recent = list(Lead.objects.select_related("user", "plan").order_by("-created_at")[:5])
    since = now - timedelta(days=7)
    monday = week_start(now, tz)
    return {
        "today_label": f"{JOURS[local.weekday()].capitalize()} {local.day} {MOIS[local.month - 1]}",
        "today_count": today_count,
        "to_call": to_call,
        "kpis": kpis(now),
        "week": week(monday, now),
        "week_title": "Cette semaine" if monday <= local.date() else "Semaine prochaine",
        "zone": zone_label(tz, now),
        "todo": [
            {"lead": lead, "who": lead_label(lead, lead.user), "when": relative(lead.created_at, now, tz)}
            for lead in todo(now)
        ],
        "recent": [
            {"lead": lead, "sector": SECTEURS.get(lead.sector, "–"), "next": next_step(lead, now) or "–"}
            for lead in recent
        ],
        "funnel": funnel(since),
        "services": services(since),
        "demo": has_demo_data(),
    }


PERIODES = {7: "7 jours", 30: "30 jours", 90: "90 jours"}


def stats(days: int, now: datetime | None = None) -> dict:
    """Page Statistiques : parcours, services, pages d'entrée et rendez-vous par format sur la période."""
    now = now or timezone.now()
    since = now - timedelta(days=days)
    visits = Event.objects.filter(name=Event.Name.VISITE, created_at__gte=since)
    pages = visits.exclude(path="").values("path").annotate(n=Count("id")).order_by("-n", "path")[:8]
    booked = (
        Appointment.objects.filter(created_at__gte=since)
        .values("format__name")
        .annotate(n=Count("id"))
        .order_by("-n", "format__name")
    )
    reservations = Event.objects.filter(name=Event.Name.RESERVATION, created_at__gte=since).count()
    return {
        "days": days,
        "label": PERIODES[days],
        "periodes": PERIODES,
        "funnel": funnel(since),
        "services": services(since, limit=10),
        "pages": [{"label": p["path"], "n": nombre(p["n"])} for p in pages],
        "formats": [{"label": b["format__name"], "n": nombre(b["n"])} for b in booked],
        "conversion": pourcent(reservations, visits.count()),
    }
