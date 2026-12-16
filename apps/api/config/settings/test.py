"""Réglages des tests (pytest-django) : PostgreSQL et Redis réels, e-mails en mémoire."""

import os

# Valeurs par défaut pour lancer les tests en local avec la pile Docker de dev.
os.environ.setdefault("DJANGO_SECRET_KEY", "cle-de-test-non-secrete")
os.environ.setdefault("DATABASE_URL", "postgres://cyrsoftlab:cyrsoftlab@localhost:5433/cyrsoftlab")
os.environ.setdefault("REDIS_URL", "redis://localhost:6380/0")

from .dev import *  # noqa: F403

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
CELERY_TASK_ALWAYS_EAGER = True
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}

# Jamais d'appel réel au modèle pendant les tests : ils simulent le client.
LLM_API_KEY = ""
LLM_BUDGET_MENSUEL = ""
CONTACT_WHATSAPP = ""

# Pas de rafraîchissement réel du site pendant les tests (le test dédié simule l'appel).
WEB_INTERNAL_URL = ""
REVALIDATION_SECRET = ""
