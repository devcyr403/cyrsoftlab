"""Liens signés des e-mails : ouvrir, modifier ou annuler un rendez-vous sans se connecter."""

from django.conf import settings
from django.core import signing

from .models import Appointment

SALT = "cyrsoftlab.rendez-vous"


def make_token(appointment: Appointment) -> str:
    return signing.dumps({"id": str(appointment.public_id)}, salt=SALT, compress=True)


def read_token(token: str) -> Appointment | None:
    """Rendez-vous du jeton, ou None si le jeton est faux. Valable tant que le rendez-vous existe."""
    try:
        data = signing.loads(token, salt=SALT)
    except signing.BadSignature:
        return None
    return Appointment.objects.select_related("format", "visitor").filter(public_id=data.get("id")).first()


def manage_url(appointment: Appointment) -> str:
    return f"{settings.SITE_URL}/rendez-vous/{make_token(appointment)}"
