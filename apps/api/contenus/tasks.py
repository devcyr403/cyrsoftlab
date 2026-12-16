"""Demande au site de relire réglages et textes (cache Next.js), après un enregistrement dans l'admin."""

import logging
import urllib.request

from celery import shared_task
from django.conf import settings

log = logging.getLogger(__name__)


@shared_task(autoretry_for=(OSError,), retry_backoff=10, max_retries=3)
def rafraichir_site() -> bool:
    url = settings.WEB_INTERNAL_URL
    secret = settings.REVALIDATION_SECRET
    if not url or not secret:
        return False
    req = urllib.request.Request(  # noqa: S310 (adresse interne fixée par la configuration)
        f"{url.rstrip('/')}/interne/revalider",
        method="POST",
        headers={"X-Revalidation": secret},
    )
    with urllib.request.urlopen(req, timeout=5) as resp:  # noqa: S310 (adresse interne fixée par la configuration)
        ok = resp.status == 204
    if not ok:
        log.warning("Rafraîchissement du site : réponse %s", resp.status)
    return ok
