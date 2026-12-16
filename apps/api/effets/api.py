"""Effets saisonniers : configuration publique lue par le site (un seul appel, sans compte)."""

from django.core.cache import cache
from django.utils import timezone
from ninja import Router, Schema

from .models import SeasonalEffect
from .signals import CACHE_KEY

# Délai de sécurité : l'enregistrement dans l'admin vide le cache aussitôt (signals.py).
CACHE_SECONDS = 60

router = Router(tags=["Effets saisonniers"])


class EffectOut(Schema):
    kind: str
    intensity: str
    densityPct: int
    maxParticles: int
    sizeMin: float
    sizeMax: float
    speedPct: int
    opacityPct: int
    colorNight: str
    colorDay: str
    windPct: int
    devices: list[str]
    pages: list[str] | None
    start: str | None
    end: str | None


class EffectsOut(Schema):
    effets: list[EffectOut]


@router.get("/saisonniers", response=EffectsOut, summary="Effets saisonniers à afficher")
def seasonal_effects(request):
    """Effets activés et pas encore terminés. Le début à venir est renvoyé : le navigateur attend l'heure."""
    payload = cache.get(CACHE_KEY)
    if payload is None:
        now = timezone.now()
        live = [
            e
            for e in SeasonalEffect.objects.filter(enabled=True)
            if e.schedule_state(now) in {"actif", "programme"}
        ]
        payload = {"effets": [e.public_config() for e in live]}
        cache.set(CACHE_KEY, payload, CACHE_SECONDS)
    return payload
