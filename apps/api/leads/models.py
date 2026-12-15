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
        A_RAPPELER = "a_rappeler", "À rappeler"
        RDV_FIXE = "rdv_fixe", "RDV fixé"
        DEVIS_ENVOYE = "devis_envoye", "Devis envoyé"
        CLIENT = "client", "Client"
        PERDU = "perdu", "Perdu"

    # Statuts encore à suivre (affichés dans « À traiter » et comptés comme prospects ouverts).
    OPEN = (Status.NOUVEAU, Status.A_RAPPELER, Status.RDV_FIXE, Status.DEVIS_ENVOYE)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="compte", on_delete=models.CASCADE, related_name="leads"
    )
    need = models.TextField("besoin", blank=True)
    source = models.CharField("source", max_length=20, choices=Source.choices, default=Source.RESERVATION)
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.NOUVEAU)
    plan = models.ForeignKey(Plan, verbose_name="plan", on_delete=models.SET_NULL, null=True, blank=True)
    next_action = models.CharField("prochaine action", max_length=200, blank=True)
    next_action_at = models.DateTimeField("pour le", null=True, blank=True)
    created_at = models.DateTimeField("créée le", auto_now_add=True)
    updated_at = models.DateTimeField("modifiée le", auto_now=True)

    class Meta:
        verbose_name = "prospect"
        verbose_name_plural = "prospects"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.user.get_full_name() or self.user.email} ({self.get_status_display()})"

    @property
    def sector(self) -> str:
        return self.plan.sector if self.plan else ""


class Note(models.Model):
    """Note interne de l'équipe sur un prospect."""

    lead = models.ForeignKey(Lead, verbose_name="prospect", on_delete=models.CASCADE, related_name="notes")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="auteur", on_delete=models.SET_NULL, null=True, editable=False
    )
    text = models.TextField("note")
    created_at = models.DateTimeField("écrite le", auto_now_add=True)

    class Meta:
        verbose_name = "note"
        verbose_name_plural = "notes"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.text[:60]


class Activity(models.Model):
    """Historique des échanges avec un prospect : contacts, rendez-vous, changements de statut."""

    class Kind(models.TextChoices):
        EMAIL = "email", "E-mail"
        WHATSAPP = "whatsapp", "WhatsApp"
        APPEL = "appel", "Appel"
        RENDEZ_VOUS = "rendez_vous", "Rendez-vous"
        STATUT = "statut", "Statut"

    lead = models.ForeignKey(
        Lead, verbose_name="prospect", on_delete=models.CASCADE, related_name="activities"
    )
    kind = models.CharField("type", max_length=20, choices=Kind.choices)
    summary = models.CharField("résumé", max_length=300)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="par", on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField("le", auto_now_add=True)

    class Meta:
        verbose_name = "échange"
        verbose_name_plural = "historique des échanges"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} : {self.summary}"
