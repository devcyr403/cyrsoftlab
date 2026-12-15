from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.utils import timezone

from .managers import UserManager


class User(AbstractBaseUser, PermissionsMixin):
    """
    Compte CyrSoftLab, identifié par son e-mail.

    Visiteurs : connexion par code, sans mot de passe. Équipe (is_staff) : mot de passe et 2FA.
    """

    email = models.EmailField("adresse e-mail", unique=True)
    first_name = models.CharField("prénom", max_length=150, blank=True)
    last_name = models.CharField("nom", max_length=150, blank=True)
    phone = models.CharField("téléphone", max_length=32, blank=True)
    company = models.CharField("entreprise", max_length=200, blank=True)
    is_staff = models.BooleanField(
        "membre de l'équipe",
        default=False,
        help_text="Accès au tableau de bord.",
    )
    is_active = models.BooleanField("actif", default=True)
    date_joined = models.DateTimeField("inscrit le", default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []

    class Meta:
        verbose_name = "utilisateur"
        verbose_name_plural = "utilisateurs"
        ordering = ["-date_joined"]

    def __str__(self) -> str:
        return self.email

    def get_full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip() or self.email

    def get_short_name(self) -> str:
        return self.first_name or self.email


class DeletionRequest(models.Model):
    """Demande de suppression d'un compte, faite depuis l'espace du visiteur, traitée par l'administrateur."""

    class Status(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente"
        TRAITEE = "traitee", "Compte supprimé"

    user = models.ForeignKey(
        User, verbose_name="compte", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Après suppression, l'adresse n'est gardée que masquée (preuve du traitement, sans donnée personnelle).
    email = models.CharField("adresse", max_length=254)
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.EN_ATTENTE)
    created_at = models.DateTimeField("demandée le", auto_now_add=True)
    processed_at = models.DateTimeField("traitée le", null=True, blank=True)
    processed_by = models.ForeignKey(
        User, verbose_name="par", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )

    class Meta:
        verbose_name = "demande de suppression"
        verbose_name_plural = "demandes de suppression"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Suppression · {self.email}"
