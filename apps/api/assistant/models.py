"""Assistant du site : fiches de connaissances, conversations et messages."""

import secrets
from decimal import Decimal

from django.db import models


def new_token() -> str:
    return secrets.token_urlsafe(24)


class Knowledge(models.Model):
    """Ce que l'assistant sait de CyrSoftLab. Il ne promet rien qui ne figure pas ici."""

    title = models.CharField("titre", max_length=120)
    body = models.TextField("contenu")
    active = models.BooleanField("utilisée par l'assistant", default=True)
    order = models.PositiveSmallIntegerField("ordre", default=0)
    updated_at = models.DateTimeField("modifiée le", auto_now=True)

    class Meta:
        verbose_name = "fiche de connaissances"
        verbose_name_plural = "connaissances de l'assistant"
        ordering = ["order", "pk"]

    def __str__(self) -> str:
        return self.title


class Conversation(models.Model):
    class Mode(models.TextChoices):
        IA = "ia", "Assistant IA"
        GUIDE = "guide", "Mode guidé"

    token = models.CharField("jeton", max_length=64, unique=True, default=new_token, editable=False)
    mode = models.CharField("mode", max_length=10, choices=Mode.choices, default=Mode.IA)
    path = models.CharField("page d'ouverture", max_length=200, blank=True)
    lead = models.ForeignKey(
        "leads.Lead",
        verbose_name="prospect",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="conversations",
    )
    sector = models.CharField("métier", max_length=40, blank=True)
    visitor_messages = models.PositiveSmallIntegerField("messages du visiteur", default=0)
    handoff = models.BooleanField("demande à parler à l'équipe", default=False)
    # Messages bruts de l'API, rejoués tels quels à chaque tour (blocs de réflexion compris).
    api_messages = models.JSONField("échanges avec le modèle", default=list, blank=True, editable=False)
    # État du mode guidé (étape, réponses choisies).
    guide_state = models.JSONField("état du mode guidé", default=dict, blank=True, editable=False)
    summary = models.TextField("résumé pour l'équipe", blank=True)
    summary_sent_at = models.DateTimeField("résumé envoyé le", null=True, blank=True)
    input_tokens = models.PositiveIntegerField("jetons lus", default=0)
    output_tokens = models.PositiveIntegerField("jetons écrits", default=0)
    cache_read_tokens = models.PositiveIntegerField("jetons lus en cache", default=0)
    cache_write_tokens = models.PositiveIntegerField("jetons mis en cache", default=0)
    cost = models.DecimalField("coût (USD)", max_digits=10, decimal_places=5, default=Decimal("0"))
    created_at = models.DateTimeField("ouverte le", auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField("dernier message le", auto_now=True)

    class Meta:
        verbose_name = "conversation"
        verbose_name_plural = "conversations"
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"Conversation du {self.created_at:%d/%m/%Y %H:%M} UTC"


class Message(models.Model):
    """Fil lisible de la conversation (ce que le visiteur et l'assistant ont vu)."""

    class Role(models.TextChoices):
        VISITEUR = "visiteur", "Visiteur"
        ASSISTANT = "assistant", "Assistant"

    conversation = models.ForeignKey(
        Conversation, verbose_name="conversation", on_delete=models.CASCADE, related_name="messages"
    )
    role = models.CharField("auteur", max_length=10, choices=Role.choices)
    text = models.TextField("texte")
    # Cartes affichées avec le message : solution, créneaux, réservation, équipe.
    cards = models.JSONField("cartes", default=list, blank=True)
    created_at = models.DateTimeField("le", auto_now_add=True)

    class Meta:
        verbose_name = "message"
        verbose_name_plural = "messages"
        ordering = ["created_at", "pk"]

    def __str__(self) -> str:
        return f"{self.get_role_display()} : {self.text[:60]}"


class Usage(models.Model):
    """Dépense par appel au modèle : sert au plafond mensuel (gardée après la purge des conversations)."""

    model = models.CharField("modèle", max_length=60)
    purpose = models.CharField("usage", max_length=20, default="reponse")
    input_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    cache_read_tokens = models.PositiveIntegerField(default=0)
    cache_write_tokens = models.PositiveIntegerField(default=0)
    cost = models.DecimalField("coût (USD)", max_digits=10, decimal_places=5, default=Decimal("0"))
    created_at = models.DateTimeField("le", auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "appel au modèle"
        verbose_name_plural = "appels au modèle"

    def __str__(self) -> str:
        return f"{self.model} {self.cost} $"
