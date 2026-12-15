"""API publique de CyrSoftLab, montée sur /api/ (Django Ninja)."""

from typing import Literal

from django.http import HttpRequest
from ninja import NinjaAPI, Schema, Status

from . import health

api = NinjaAPI(
    title="API CyrSoftLab",
    version="0.1.0",
    description="API du site vitrine : santé, puis comptes, réservation et assistant (lots suivants).",
    urls_namespace="api",
)


class HealthOut(Schema):
    status: Literal["ok", "degraded"]
    db: bool
    redis: bool


@api.get("/health", response={200: HealthOut, 503: HealthOut}, tags=["Santé"], summary="État de l'API")
def get_health(request: HttpRequest):
    db = health.database_ok()
    cache = health.redis_ok()
    ok = db and cache
    return Status(200 if ok else 503, HealthOut(status="ok" if ok else "degraded", db=db, redis=cache))
