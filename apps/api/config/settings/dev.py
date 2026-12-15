"""Réglages de développement : Docker Compose dev ou lancement local."""

from .base import *  # noqa: F403
from .base import env

DEBUG = env.bool("DJANGO_DEBUG", default=True)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=["localhost", "127.0.0.1", "0.0.0.0", "api"])  # noqa: S104

# En dev, les e-mails partent vers Mailpit (http://localhost:8025).
EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.smtp.EmailBackend")
EMAIL_HOST = env("SMTP_HOST", default="localhost")
EMAIL_PORT = env.int("SMTP_PORT", default=1025)
EMAIL_USE_SSL = env.bool("SMTP_USE_SSL", default=False)
EMAIL_USE_TLS = env.bool("SMTP_USE_TLS", default=False)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="CyrSoftLab <ne-pas-repondre@localhost>")

# Fichiers statiques sans manifeste en dev (pas besoin de collectstatic).
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
