"""Contenu des e-mails de rendez-vous et invitation .ics. Couleurs reprises de tokens.json (mode Jour)."""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from icalendar import Calendar, Event, vCalAddress, vText

from booking.links import manage_url
from booking.models import Appointment, BookingPolicy

# Objet de chaque e-mail, par type et destinataire.
SUBJECTS = {
    ("confirmation", "visitor"): "Votre rendez-vous est confirmé",
    ("demande", "visitor"): "Votre demande de rencontre est bien reçue",
    ("modification", "visitor"): "Votre rendez-vous a changé",
    ("annulation", "visitor"): "Votre rendez-vous est annulé",
    ("rappel_veille", "visitor"): "Rappel : votre rendez-vous approche",
    ("rappel_heure", "visitor"): "Votre rendez-vous commence bientôt",
    ("equipe", "created"): "Nouvelle réservation",
    ("equipe", "rescheduled"): "Rendez-vous déplacé",
    ("equipe", "cancelled"): "Rendez-vous annulé",
    ("equipe", "confirmed"): "Rencontre confirmée",
}


@cache
def colors() -> dict[str, str]:
    """Couleurs du mode Jour pour les e-mails (les clients de messagerie ignorent les variables CSS)."""
    tokens = json.loads(Path(settings.DESIGN_TOKENS_PATH).read_text(encoding="utf-8"))
    values = {t["name"]: t["value"]["jour"] for t in tokens["color"]["tokens"]}
    return {k.replace("-", "_"): v for k, v in values.items() if isinstance(v, str)}


def _local(appointment: Appointment) -> dict[str, str]:
    """Date et heure dans le fuseau de l'équipe : un e-mail ne connaît pas le fuseau du lecteur."""
    tz = ZoneInfo(BookingPolicy.current().timezone)
    start = appointment.start.astimezone(tz)
    end = appointment.end.astimezone(tz)
    jours = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
    mois = [
        "janvier", "février", "mars", "avril", "mai", "juin",
        "juillet", "août", "septembre", "octobre", "novembre", "décembre",
    ]  # fmt: skip
    offset = start.utcoffset()
    hours = int(offset.total_seconds() // 3600) if offset else 0
    zone = "GMT" if hours == 0 else f"GMT{hours:+d}"
    return {
        "date": f"{jours[start.weekday()]} {start.day} {mois[start.month - 1]} {start.year}",
        "time": f"{start:%H:%M} à {end:%H:%M} ({zone})",
    }


def ics(appointment: Appointment, *, cancel: bool = False) -> bytes:
    cal = Calendar()
    cal.add("prodid", "-//CyrSoftLab//Rendez-vous//FR")
    cal.add("version", "2.0")
    cal.add("method", "CANCEL" if cancel else "REQUEST")
    event = Event()
    event.add("uid", f"{appointment.public_id}@cyrsoftlab")
    event.add("sequence", appointment.sequence)
    event.add("dtstamp", appointment.updated_at)
    event.add("dtstart", appointment.start)
    event.add("dtend", appointment.end)
    event.add("summary", f"CyrSoftLab · {appointment.format.name}")
    description = [f"Format : {appointment.format.name}", f"Gérer le rendez-vous : {manage_url(appointment)}"]
    if appointment.meet_url:
        description.insert(1, f"Visio : {appointment.meet_url}")
        event.add("location", appointment.meet_url)
    event.add("description", "\n".join(description))
    event.add("status", "CANCELLED" if cancel else "CONFIRMED")
    if settings.DEFAULT_FROM_EMAIL:
        organizer = vCalAddress(f"MAILTO:{settings.DEFAULT_FROM_EMAIL}")
        organizer.params["cn"] = vText("CyrSoftLab")
        event["organizer"] = organizer
    attendee = vCalAddress(f"MAILTO:{appointment.visitor.email}")
    attendee.params["cn"] = vText(appointment.visitor.get_full_name())
    attendee.params["role"] = vText("REQ-PARTICIPANT")
    event.add("attendee", attendee, encode=0)
    cal.add_component(event)
    return cal.to_ical()


def team_recipients(appointment: Appointment) -> list[str]:
    from contenus.reglages import email_alertes

    alertes = email_alertes()
    return [alertes] if alertes else [appointment.host.email]


def build(appointment: Appointment, kind: str, audience: str, event: str = "") -> EmailMultiAlternatives:
    """Message prêt à partir. audience : « visitor » ou « team » ; event précise l'alerte de l'équipe."""
    from agenda import google

    key = (kind, "visitor") if audience == "visitor" else ("equipe", event)
    subject = f"[CyrSoftLab] {SUBJECTS[key]}"
    context = {
        "appointment": appointment,
        "kind": kind,
        "event": event,
        "when": _local(appointment),
        "manage_url": manage_url(appointment),
        "site_url": settings.SITE_URL,
        "c": colors(),
        "google_ok": google.is_configured(),
        "admin_url": f"{settings.SITE_URL}/admin/booking/appointment/{appointment.pk}/change/",
    }
    template = "emails/rendez_vous_visiteur" if audience == "visitor" else "emails/rendez_vous_equipe"
    text = render_to_string(f"{template}.txt", context)
    html = render_to_string(f"{template}.html", context)
    to = [appointment.visitor.email] if audience == "visitor" else team_recipients(appointment)
    message = EmailMultiAlternatives(subject, text, settings.DEFAULT_FROM_EMAIL or None, to)
    message.attach_alternative(html, "text/html")
    if audience == "visitor" and kind in {"confirmation", "modification", "annulation"}:
        message.attach("rendez-vous.ics", ics(appointment, cancel=kind == "annulation"), "text/calendar")
    return message


def staff_recipients() -> list[str]:
    """Alertes de l'assistant : adresse des alertes (admin, sinon TEAM_ALERT_EMAIL), sinon toute l'équipe."""
    from django.contrib.auth import get_user_model

    from contenus.reglages import email_alertes

    if alertes := email_alertes():
        return [alertes]
    return list(
        get_user_model().objects.filter(is_staff=True, is_active=True).values_list("email", flat=True)
    )


def build_assistant(conversation, event: str) -> EmailMultiAlternatives:
    """Résumé d'une conversation pour l'équipe, ou alerte de plafond mensuel (event = « plafond »)."""
    if event == "plafond":
        subject = "[CyrSoftLab] Assistant : plafond mensuel atteint"
    elif event == "equipe":
        subject = "[CyrSoftLab] Un visiteur demande à parler à l'équipe"
    elif event == "prospect":
        subject = "[CyrSoftLab] Nouveau prospect venu de l'assistant"
    else:
        subject = "[CyrSoftLab] Résumé d'une conversation de l'assistant"
    context = {
        "conversation": conversation,
        "event": event,
        "lead": conversation.lead if conversation else None,
        "c": colors(),
        "budget": settings.LLM_BUDGET_MENSUEL,
        "admin_url": (
            f"{settings.SITE_URL}/admin/assistant/conversation/{conversation.pk}/change/"
            if conversation
            else ""
        ),
    }
    text = render_to_string("emails/assistant_equipe.txt", context)
    html = render_to_string("emails/assistant_equipe.html", context)
    message = EmailMultiAlternatives(subject, text, settings.DEFAULT_FROM_EMAIL or None, staff_recipients())
    message.attach_alternative(html, "text/html")
    return message
