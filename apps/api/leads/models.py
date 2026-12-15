from django.conf import settings
from django.db import models


class Plan(models.Model):
    """Sélection faite dans l'établi du site (métier et outils), jointe à la réservation."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="compte",
        on_delete=models.CASCADE,
        related_name="plans",
        null=True,
    )
    sector = models.CharField("métier", max_length=40)
    tools = models.JSONField("outils", default=list, blank=True)
    created_at = models.DateTimeField("créé le", auto_now_add=True)

    class Meta:
        verbose_name = "plan de l'établi"
        verbose_name_plural = "plans de l'établi"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        outils = ", ".join(self.tools) if self.tools else "aucun outil"
        return f"{self.sector} : {outils}"


class Lead(models.Model):
    """Fiche prospect : un besoin exprimé par un visiteur, relié à son compte et à son plan."""

    class Source(models.TextChoices):
        RESERVATION = "reservation", "Réservation"
        ASSISTANT = "assistant", "Assistant"

    class Status(models.TextChoices):
        NOUVEAU = "nouveau", "Nouveau"
        EN_COURS = "en_cours", "En cours"
        GAGNE = "gagne", "Gagné"
        SANS_SUITE = "sans_suite", "Sans suite"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="compte", on_delete=models.CASCADE, related_name="leads"
    )
    need = models.TextField("besoin", blank=True)
    source = models.CharField("source", max_length=20, choices=Source.choices, default=Source.RESERVATION)
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.NOUVEAU)
    plan = models.ForeignKey(Plan, verbose_name="plan", on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField("créée le", auto_now_add=True)
    updated_at = models.DateTimeField("modifiée le", auto_now=True)

    class Meta:
        verbose_name = "prospect"
        verbose_name_plural = "prospects"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.user} ({self.get_status_display()})"
