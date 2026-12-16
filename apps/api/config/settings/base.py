"""
Réglages communs. Toute valeur propre à un environnement vient des variables d'environnement
(voir apps/api/.env.example) ; aucun secret n'est écrit ici.
"""

from pathlib import Path

import environ

from config.unfold import unfold_settings

BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env()
# En local hors Docker, un fichier apps/api/.env peut compléter l'environnement.
env.read_env(BASE_DIR / ".env", overwrite=False)

SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=[])
CSRF_TRUSTED_ORIGINS = env.list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])

INSTALLED_APPS = [
    # Unfold doit précéder django.contrib.admin.
    "unfold",
    "unfold.contrib.filters",
    "unfold.contrib.forms",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    "anymail",
    "allauth",
    "allauth.account",
    "allauth.mfa",
    "allauth.headless",
    "ninja",
    # Applications du projet
    "accounts",
    "core",
    "leads",
    "booking",
    "agenda",
    "notifications",
    "analytics",
    "tableau",
    "assistant",
    "effets",
    "contenus",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
    "accounts.middleware.StaffMfaRequiredMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Base de données : PostgreSQL 17 (DATABASE_URL=postgres://utilisateur:motdepasse@hôte:5432/base)
DATABASES = {"default": env.db("DATABASE_URL")}
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DATABASE_CONN_MAX_AGE", default=60)
DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Redis : cache, limites de tentatives (allauth) et file Celery.
REDIS_URL = env("REDIS_URL")
CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": REDIS_URL,
        "OPTIONS": {"CLIENT_CLASS": "django_redis.client.DefaultClient"},
    }
}

# Comptes : modèle personnalisé, l'e-mail sert d'identifiant.
AUTH_USER_MODEL = "accounts.User"
AUTHENTICATION_BACKENDS = [
    "django.contrib.auth.backends.ModelBackend",
    "allauth.account.auth_backends.AuthenticationBackend",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# django-allauth : connexion par code envoyé par e-mail, sans mot de passe pour les visiteurs.
ACCOUNT_LOGIN_METHODS = {"email"}
ACCOUNT_SIGNUP_FIELDS = ["email*"]
# Formulaire de connexion avec mot de passe pour l'équipe (voir accounts/forms.py).
ACCOUNT_FORMS = {"login": "accounts.forms.LoginForm"}
ACCOUNT_ADAPTER = "accounts.adapter.AccountAdapter"
ACCOUNT_USER_MODEL_USERNAME_FIELD = None
ACCOUNT_UNIQUE_EMAIL = True
ACCOUNT_PREVENT_ENUMERATION = True  # ne jamais dire si l'adresse existe déjà
ACCOUNT_EMAIL_VERIFICATION = "mandatory"
ACCOUNT_EMAIL_VERIFICATION_BY_CODE_ENABLED = True
ACCOUNT_LOGIN_BY_CODE_ENABLED = True
ACCOUNT_LOGIN_BY_CODE_TIMEOUT = 10 * 60  # 10 minutes
ACCOUNT_LOGIN_BY_CODE_MAX_ATTEMPTS = 5
ACCOUNT_RATE_LIMITS = {
    # 3 envois par adresse et par heure, et une limite par adresse IP.
    "request_login_code": "20/h/ip,3/h/key",
}
# Objet des e-mails : « [CyrSoftLab] … » quel que soit le nom d'hôte.
ACCOUNT_EMAIL_SUBJECT_PREFIX = "[CyrSoftLab] "
ALLAUTH_USER_CODE_FORMAT = {"numeric": True, "length": 6, "dashed": False}
LOGIN_URL = "account_login"
LOGIN_REDIRECT_URL = "/"
ACCOUNT_LOGOUT_REDIRECT_URL = "/"

# Double authentification de l'équipe (django-allauth MFA).
MFA_SUPPORTED_TYPES = ["totp", "recovery_codes"]
MFA_TOTP_ISSUER = "CyrSoftLab"
# Obligatoire pour accéder à /admin/ (accounts/middleware.py) ; désactivable en local seulement.
STAFF_MFA_REQUIRED = env.bool("STAFF_MFA_REQUIRED", default=True)

# Sessions : cookies HttpOnly, SameSite=Lax (Secure en production).
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"

# Langue et dates : stockées en UTC, affichées dans le fuseau de l'utilisateur.
LANGUAGE_CODE = "fr"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

# Fichiers statiques (servis par WhiteNoise derrière Caddy).
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# E-mails : SMTP de la messagerie pro (Hostinger) ; un fournisseur transactionnel
# peut prendre le relais via django-anymail sans changer le code.
EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.smtp.EmailBackend")
EMAIL_HOST = env("SMTP_HOST", default="")
EMAIL_PORT = env.int("SMTP_PORT", default=465)
EMAIL_HOST_USER = env("SMTP_USER", default="")
EMAIL_HOST_PASSWORD = env("SMTP_PASSWORD", default="")
EMAIL_USE_SSL = env.bool("SMTP_USE_SSL", default=True)
EMAIL_USE_TLS = env.bool("SMTP_USE_TLS", default=False)
EMAIL_TIMEOUT = 20
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="")
SERVER_EMAIL = DEFAULT_FROM_EMAIL
ANYMAIL = env.json("ANYMAIL", default={})

# Celery : tâches de fond et tâches planifiées.
CELERY_BROKER_URL = env("CELERY_BROKER_URL", default=REDIS_URL)
CELERY_RESULT_BACKEND = env("CELERY_RESULT_BACKEND", default=REDIS_URL)
CELERY_TIMEZONE = TIME_ZONE
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 5 * 60
CELERY_BEAT_SCHEDULE = {
    # Tâche témoin : prouve que Beat et le worker tournent.
    "ping-toutes-les-5-minutes": {"task": "core.tasks.ping", "schedule": 5 * 60},
    # Comptes créés pour un code jamais saisi : supprimés après 24 h.
    "purge-comptes-non-verifies": {
        "task": "notifications.tasks.purge_unverified_accounts",
        "schedule": 60 * 60,
    },
    # Lot 5 : rappels des rendez-vous, résumés des conversations inactives, purge après 12 mois.
    "rappels-rendez-vous": {"task": "notifications.tasks.send_reminders", "schedule": 5 * 60},
    "resumes-assistant": {"task": "assistant.tasks.summarize_idle", "schedule": 10 * 60},
    "purge-conversations": {"task": "assistant.tasks.purge_conversations", "schedule": 24 * 60 * 60},
    # Lot 6 : prospects sans suite supprimés après 24 mois.
    "purge-prospects": {"task": "accounts.tasks.purge_stale_leads", "schedule": 24 * 60 * 60},
}

# Admin Django avec le thème Unfold aux couleurs Forge (lues dans tokens.json).
DESIGN_TOKENS_PATH = Path(
    env("DESIGN_TOKENS_PATH", default=str(BASE_DIR.parent.parent / "design-system/project/tokens.json"))
)
UNFOLD = unfold_settings(DESIGN_TOKENS_PATH)

# Services externes (lots suivants) : lus ici pour être documentés en un seul endroit.
GOOGLE_CLIENT_ID = env("GOOGLE_CLIENT_ID", default="")
GOOGLE_CLIENT_SECRET = env("GOOGLE_CLIENT_SECRET", default="")
GOOGLE_CALENDAR_ID = env("GOOGLE_CALENDAR_ID", default="") or "primary"
# Clé Fernet qui chiffre le jeton Google en base. Pour la générer :
# python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
GOOGLE_TOKEN_KEY = env("GOOGLE_TOKEN_KEY", default="")

# Adresse publique du site : liens des e-mails (rendez-vous, modification, annulation).
SITE_URL = (env("SITE_URL", default="") or "http://localhost:3000").rstrip("/")
# Adresse des alertes de l'équipe (réservation, annulation). Vide : le membre de l'équipe concerné.
TEAM_ALERT_EMAIL = env("TEAM_ALERT_EMAIL", default="")

# Mode API d'allauth pour le site (Next.js) : client navigateur, session par cookie et CSRF.
HEADLESS_CLIENTS = ("browser",)
HEADLESS_ONLY = False
LLM_PROVIDER = env("LLM_PROVIDER", default="") or "anthropic"
LLM_API_KEY = env("LLM_API_KEY", default="")
LLM_MODEL = env("LLM_MODEL", default="") or "claude-opus-5-5"
# Effort du modèle pour la conversation (low, medium, high) : « low » suffit à un échange court.
LLM_EFFORT = env("LLM_EFFORT", default="") or "low"
# Plafond de dépense par mois civil, en dollars. Vide : pas de plafond.
LLM_BUDGET_MENSUEL = env("LLM_BUDGET_MENSUEL", default="")
# Demandes de code de connexion par heure et par adresse IP (relevé seulement pour les tests de bout en bout).
ACCOUNT_PREPARATIONS_PER_HOUR = env.int("ACCOUNT_PREPARATIONS_PER_HOUR", default=20)
# Conversations ouvertes par heure et par adresse IP (relevé seulement pour les tests de bout en bout).
ASSISTANT_CONVERSATIONS_PER_HOUR = env.int("ASSISTANT_CONVERSATIONS_PER_HOUR", default=10)
# Numéro WhatsApp de l'équipe (format international). Le réglage de l'admin (Site > Coordonnées) le remplace.
CONTACT_WHATSAPP = env("CONTACT_WHATSAPP", default="")

# Rafraîchissement du site après une modification dans l'admin (rubrique Site) : adresse interne du conteneur
# Next.js et secret partagé avec lui. Vides : le site relit réglages et textes toutes les 5 minutes.
WEB_INTERNAL_URL = env("WEB_INTERNAL_URL", default="")
REVALIDATION_SECRET = env("REVALIDATION_SECRET", default="")

# Suivi des erreurs (GlitchTip, compatible Sentry). Vide : désactivé.
SENTRY_DSN = env("SENTRY_DSN", default="")
if SENTRY_DSN:
    import sentry_sdk

    sentry_sdk.init(
        dsn=SENTRY_DSN,
        environment=env("SENTRY_ENVIRONMENT", default="production"),
        release=env("IMAGE_TAG", default="") or None,
        traces_sample_rate=0,
        # Aucune donnée de visiteur : ni compte, ni corps de requête, ni cookies, ni messages à l'assistant.
        data_collection={
            "user_info": False,
            "http_bodies": [],
            "cookies": {"mode": "off"},
            "url_query_params": {"mode": "off"},
            "gen_ai": {"inputs": False, "outputs": False},
            "database_query_data": False,
            "stack_frame_variables": False,
        },
    )

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": env("LOG_LEVEL", default="INFO")},
}
