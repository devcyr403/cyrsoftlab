"""API publique de CyrSoftLab, montée sur /api/ (Django Ninja)."""

from typing import Literal

from django.conf import settings
from django.http import HttpRequest
from ninja import NinjaAPI, Schema, Status

from . import health

api = NinjaAPI(
    title="API CyrSoftLab",
    version="0.1.0",
    description="API du site : santé, comptes visiteurs et réservation.",
    urls_namespace="api",
    # Documentation interactive seulement en développement.
    docs_url="/docs" if settings.DEBUG else None,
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


# Routeurs des applications (importés ici pour éviter les imports circulaires au chargement).
from accounts.api import router as accounts_router  # noqa: E402
from analytics.api import router as analytics_router  # noqa: E402
from assistant.api import router as assistant_router  # noqa: E402
from booking.api import router as booking_router  # noqa: E402
from contenus.api import router as site_router  # noqa: E402
from core.errors import router as errors_router  # noqa: E402
from effets.api import router as effets_router  # noqa: E402

api.add_router("/comptes", accounts_router)
api.add_router("/reservation", booking_router)
api.add_router("/statistiques", analytics_router)
api.add_router("/assistant", assistant_router)
api.add_router("/erreurs", errors_router)
api.add_router("/effets", effets_router)
api.add_router("/site", site_router)
