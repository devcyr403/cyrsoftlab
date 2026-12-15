from django.db import models


class NotificationLog(models.Model):
    """Trace de chaque message envoyé (ou en échec) : sert au suivi et, au lot 5, aux rappels."""

    class Kind(models.TextChoices):
        CONFIRMATION = "confirmation", "Confirmation de rendez-vous"
        DEMANDE = "demande", "Demande de rencontre reçue"
        MODIFICATION = "modification", "Rendez-vous modifié"
        ANNULATION = "annulation", "Rendez-vous annulé"
        EQUIPE = "equipe", "Alerte à l'équipe"
        RAPPEL_VEILLE = "rappel_veille", "Rappel la veille"
        RAPPEL_HEURE = "rappel_heure", "Rappel une heure avant"
        ASSISTANT = "assistant", "Assistant : résumé ou alerte"

    class Status(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente"
        ENVOYE = "envoye", "Envoyé"
        ECHEC = "echec", "Échec"

    kind = models.CharField("type", max_length=20, choices=Kind.choices)
    # Ce qui a déclenché l'envoi (created, confirmed, rescheduled, cancelled) et pour qui (visitor, team).
    event = models.CharField("événement", max_length=20, blank=True)
    audience = models.CharField("public", max_length=10, default="visitor")
    channel = models.CharField("canal", max_length=20, default="email")
    recipient = models.CharField("destinataire", max_length=254)
    subject = models.CharField("objet", max_length=200, blank=True)
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.EN_ATTENTE)
    error = models.TextField("erreur", blank=True)
    appointment = models.ForeignKey(
        "booking.Appointment",
        verbose_name="rendez-vous",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )
    conversation = models.ForeignKey(
        "assistant.Conversation",
        verbose_name="conversation",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )
    created_at = models.DateTimeField("créé le", auto_now_add=True)
    sent_at = models.DateTimeField("envoyé le", null=True, blank=True)

    class Meta:
        verbose_name = "envoi"
        verbose_name_plural = "journal des envois"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} → {self.recipient}"
