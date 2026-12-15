"""
Google Agenda et Meet, par l'API Google Calendar v3.

Le compte de l'équipe est connecté une fois depuis l'admin (agenda/views.py). Sans identifiants Google,
sans compte connecté ou sans clé de chiffrement, `is_configured()` est faux et la réservation se passe
de l'agenda (pas de lecture des plages occupées, pas de lien Meet).
"""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from django.conf import settings
from django.utils.dateparse import parse_datetime

if TYPE_CHECKING:
    from booking.models import Appointment

SCOPES = [
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/calendar.freebusy",
    "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
]
TOKEN_URI = "https://oauth2.googleapis.com/token"  # noqa: S105 (adresse, pas un secret)
AUTH_URI = "https://accounts.google.com/o/oauth2/auth"


def client_config() -> dict:
    return {
        "web": {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "auth_uri": AUTH_URI,
            "token_uri": TOKEN_URI,
        }
    }


def has_client() -> bool:
    return bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET and settings.GOOGLE_TOKEN_KEY)


def is_configured() -> bool:
    from .models import GoogleAccount

    return has_client() and GoogleAccount.objects.exists()


def _service():
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    from .models import GoogleAccount

    account = GoogleAccount.current()
    if account is None:
        raise RuntimeError("Aucun compte Google Agenda connecté.")
    credentials = Credentials(
        None,
        refresh_token=account.refresh_token,
        token_uri=TOKEN_URI,
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
        scopes=SCOPES,
    )
    return build("calendar", "v3", credentials=credentials, cache_discovery=False), account.calendar_id


def busy(start: datetime, end: datetime) -> list[tuple[datetime, datetime]]:
    """Plages occupées de l'agenda de l'équipe."""
    service, calendar_id = _service()
    body = {"timeMin": start.isoformat(), "timeMax": end.isoformat(), "items": [{"id": calendar_id}]}
    result = service.freebusy().query(body=body).execute()
    periods = result.get("calendars", {}).get(calendar_id, {}).get("busy", [])
    return [(parse_datetime(p["start"]), parse_datetime(p["end"])) for p in periods]


def _event_body(appointment: Appointment) -> dict:
    visitor = appointment.visitor
    lines = [f"Format : {appointment.format.name}"]
    if appointment.phone:
        lines.append(f"Téléphone : {appointment.phone}")
    if appointment.project:
        lines += ["", "Projet :", appointment.project]
    return {
        "summary": f"CyrSoftLab · {appointment.format.name} avec {visitor.get_full_name()}",
        "description": "\n".join(lines),
        "start": {"dateTime": appointment.start.isoformat()},
        "end": {"dateTime": appointment.end.isoformat()},
        "attendees": [{"email": visitor.email}],
    }


def create_event(appointment: Appointment) -> tuple[str, str]:
    """Crée l'événement (avec un lien Meet pour une visio). Renvoie (identifiant, lien Meet)."""
    service, calendar_id = _service()
    body = _event_body(appointment)
    if appointment.format.code == "visio":
        body["conferenceData"] = {
            "createRequest": {
                "requestId": str(appointment.public_id),
                "conferenceSolutionKey": {"type": "hangoutsMeet"},
            }
        }
    # sendUpdates="none" : l'invitation part avec notre e-mail de confirmation (fichier .ics).
    event = (
        service.events()
        .insert(calendarId=calendar_id, body=body, conferenceDataVersion=1, sendUpdates="none")
        .execute()
    )
    return event["id"], event.get("hangoutLink", "")


def update_event(appointment: Appointment) -> None:
    service, calendar_id = _service()
    service.events().patch(
        calendarId=calendar_id,
        eventId=appointment.google_event_id,
        body=_event_body(appointment),
        sendUpdates="none",
    ).execute()


def delete_event(appointment: Appointment) -> None:
    service, calendar_id = _service()
    service.events().delete(
        calendarId=calendar_id, eventId=appointment.google_event_id, sendUpdates="none"
    ).execute()


def account_email() -> str:
    """Adresse du compte connecté (agenda principal)."""
    service, _ = _service()
    return service.calendarList().get(calendarId="primary").execute().get("id", "")
