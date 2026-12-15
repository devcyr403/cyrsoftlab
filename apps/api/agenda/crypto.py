"""Chiffrement du jeton Google en base (Fernet, clé GOOGLE_TOKEN_KEY fournie par l'environnement)."""

from cryptography.fernet import Fernet
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def _fernet() -> Fernet:
    key = settings.GOOGLE_TOKEN_KEY
    if not key:
        raise ImproperlyConfigured("GOOGLE_TOKEN_KEY manquante : impossible de stocker le jeton Google.")
    return Fernet(key.encode())


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    return _fernet().decrypt(value.encode()).decode()
