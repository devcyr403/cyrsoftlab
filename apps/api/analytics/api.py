"""Réception des étapes du parcours envoyées par le site (navigator.sendBeacon)."""

import re

from django.core.cache import cache
from django.http import HttpRequest
from ninja import Field, Router, Schema

from .models import Event

router = Router(tags=["Statistiques"])

# Étapes que le site peut envoyer ; « reservation » est enregistrée par l'API elle-même.
FROM_SITE = {Event.Name.VISITE, Event.Name.ETABLI, Event.Name.SOLUTION, Event.Name.RESERVATION_DEBUT}
LIMIT_PER_HOUR = 300
SAFE = re.compile(r"^[a-z0-9/_-]*$")


class EventIn(Schema):
    name: str = Field(max_length=30)
    path: str = Field("", max_length=200)
    detail: str = Field("", max_length=60)


def _client_ip(request: HttpRequest) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR", "")


@router.post("/evenements", response={204: None}, summary="Étape du parcours (anonyme)")
def record(request: HttpRequest, data: EventIn):
    # Toujours 204 : le site n'attend rien. L'adresse IP sert seulement à la limite, sans être gardée.
    key = f"evenements:{_client_ip(request)}"
    count = cache.get_or_set(key, 0, timeout=3600)
    if count >= LIMIT_PER_HOUR or data.name not in FROM_SITE:
        return 204, None
    cache.incr(key)
    path = data.path.split("?")[0].split("#")[0].lower()
    detail = data.detail.lower()
    Event.objects.create(
        name=data.name, path=path if SAFE.match(path) else "", detail=detail if SAFE.match(detail) else ""
    )
    return 204, None
