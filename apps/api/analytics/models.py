from django.db import models


class Event(models.Model):
    """
    Étape du parcours d'un visiteur, sans donnée personnelle : ni adresse IP, ni cookie, ni compte.
    Sert au parcours de conversion et aux services consultés du tableau de bord.
    """

    class Name(models.TextChoices):
        VISITE = "visite", "Visite"
        ETABLI = "etabli", "Établi utilisé"
        ASSISTANT = "assistant", "Assistant ouvert"
        SOLUTION = "solution", "Solution consultée"
        RESERVATION_DEBUT = "reservation_debut", "Réservation commencée"
        RESERVATION = "reservation", "Rendez-vous réservé"

    name = models.CharField("étape", max_length=30, choices=Name.choices)
    path = models.CharField("page", max_length=200, blank=True)
    detail = models.CharField("détail", max_length=60, blank=True)
    created_at = models.DateTimeField("le", auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "événement"
        verbose_name_plural = "événements"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["name", "created_at"])]

    def __str__(self) -> str:
        return f"{self.get_name_display()} {self.detail}".strip()
