from booking import links
from booking.models import Appointment

from .conftest import at


def test_jeton_signe(hote, visiteur, visio, settings):
    settings.SITE_URL = "https://exemple.tg"
    a = Appointment.objects.create(visitor=visiteur, host=hote, format=visio, start=at(10), end=at(10, 30))
    token = links.make_token(a)
    assert links.read_token(token) == a
    assert links.manage_url(a) == f"https://exemple.tg/rendez-vous/{token}"


def test_jeton_modifie_refuse(hote, visiteur, visio):
    a = Appointment.objects.create(visitor=visiteur, host=hote, format=visio, start=at(10), end=at(10, 30))
    token = links.make_token(a)
    assert links.read_token(token[:-2] + ("aa" if not token.endswith("aa") else "bb")) is None
    assert links.read_token("n-importe-quoi") is None
