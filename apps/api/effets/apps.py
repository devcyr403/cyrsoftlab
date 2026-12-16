from django.apps import AppConfig


class EffetsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "effets"
    verbose_name = "Effets saisonniers"

    def ready(self):
        from . import signals  # noqa: F401
