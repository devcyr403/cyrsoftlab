"""Réglages de production : derrière Caddy, en HTTPS."""

from .base import *  # noqa: F403
from .base import env

DEBUG = False

# Caddy termine le TLS et transmet X-Forwarded-Proto.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
SECURE_SSL_REDIRECT = env.bool("DJANGO_SECURE_SSL_REDIRECT", default=True)
# Le contrôle de santé interne (conteneur à conteneur) passe en HTTP.
SECURE_REDIRECT_EXEMPT = [r"^api/health$"]
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = env.int("DJANGO_HSTS_SECONDS", default=60 * 60 * 24 * 365)
# Pas de includeSubDomains : d'autres projets utilisent des sous-domaines de cyrsoftlab.com (serveur partagé).
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False
# W005 : sous-domaines exclus volontairement (ci-dessus). W021 : préinscription HSTS dans les navigateurs,
# difficile à annuler, à décider après la mise en ligne.
SILENCED_SYSTEM_CHECKS = ["security.W005", "security.W021"]
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"

# La double authentification de l'équipe ne se désactive pas en production.
STAFF_MFA_REQUIRED = True
