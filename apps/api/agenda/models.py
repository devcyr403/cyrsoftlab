from django.conf import settings
from django.db import models

from . import crypto


class GoogleAccount(models.Model):
    """Compte Gmail de l'équipe connecté par OAuth : lecture des plages occupées, création des rendez-vous."""

    email = models.EmailField("compte Google", blank=True)
    calendar_id = models.CharField(
        "agenda",
        max_length=200,
        default="primary",
        help_text="« primary » pour l'agenda principal du compte.",
    )
    refresh_token_encrypted = models.TextField("jeton (chiffré)", editable=False)
    connected_at = models.DateTimeField("connecté le", auto_now=True)
    connected_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="connecté par",
        on_delete=models.SET_NULL,
        null=True,
        editable=False,
    )

    class Meta:
        verbose_name = "compte Google Agenda"
        verbose_name_plural = "compte Google Agenda"

    def __str__(self) -> str:
        return self.email or "Compte Google"

    @property
    def refresh_token(self) -> str:
        return crypto.decrypt(self.refresh_token_encrypted)

    @refresh_token.setter
    def refresh_token(self, value: str) -> None:
        self.refresh_token_encrypted = crypto.encrypt(value)

    @classmethod
    def current(cls) -> "GoogleAccount | None":
        return cls.objects.order_by("-connected_at").first()
