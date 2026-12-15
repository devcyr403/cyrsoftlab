"""Erreurs du site Next.js (navigateur et serveur) relayées vers le suivi des erreurs de l'API."""

from django.conf import settings
from django.core.cache import cache
from django.http import HttpRequest
from ninja import Field, Router, Schema

router = Router(tags=["Santé"])

# 30 rapports par heure et par adresse : un bug en boucle ne noie pas le suivi.
PER_HOUR = 30


class ErrorIn(Schema):
    message: str = Field(..., max_length=500)
    source: str = Field("navigateur", max_length=20)
    path: str = Field("", max_length=200)
    stack: str = Field("", max_length=4000)
    digest: str = Field("", max_length=100)


def _ip(request: HttpRequest) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR", "")


@router.post("", response={204: None}, summary="Signaler une erreur du site", auth=None)
def report(request: HttpRequest, data: ErrorIn):
    key = f"erreurs:{_ip(request)}"
    count = cache.get_or_set(key, 0, timeout=3600)
    if count >= PER_HOUR or not settings.SENTRY_DSN:
        return 204, None
    cache.incr(key)
    import sentry_sdk

    with sentry_sdk.new_scope() as scope:
        scope.set_tag("site", data.source)
        scope.set_tag("page", data.path.split("?")[0])
        if data.digest:
            scope.set_tag("digest", data.digest)
        scope.set_extra("pile", data.stack)
        sentry_sdk.capture_message(f"Site ({data.source}) : {data.message}", level="error")
    return 204, None
