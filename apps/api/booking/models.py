import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import DateTimeRangeField, RangeBoundary, RangeOperators
from django.db import models
from django.db.models import Func, Q


class TsTzRange(Func):
    """Intervalle [début, fin) PostgreSQL, pour la contrainte d'exclusion."""

    function = "TSTZRANGE"
    output_field = DateTimeRangeField()


class BookingPolicy(models.Model):
    """Règles générales de réservation. Une seule ligne, modifiable dans l'admin."""

    timezone = models.CharField(
        "fuseau de l'équipe",
        max_length=64,
        default="Africa/Lome",
        help_text="Fuseau des horaires de disponibilité.",
    )
    min_notice_hours = models.PositiveSmallIntegerField(
        "délai minimal avant un rendez-vous (heures)", default=4
    )
    horizon_days = models.PositiveSmallIntegerField("période réservable (jours)", default=21)
    change_limit_hours = models.PositiveSmallIntegerField(
        "modification ou annulation par le visiteur jusqu'à (heures avant)", default=12
    )
    slot_step_minutes = models.PositiveSmallIntegerField("pas entre deux créneaux (minutes)", default=30)
    hold_minutes = models.PositiveSmallIntegerField(
        "blocage d'un créneau pendant la confirmation (minutes)", default=5
    )
    reminder_long_hours = models.PositiveSmallIntegerField(
        "premier rappel (heures avant)", default=24, help_text="0 : pas de premier rappel."
    )
    reminder_short_minutes = models.PositiveSmallIntegerField(
        "second rappel (minutes avant)", default=60, help_text="0 : pas de second rappel."
    )

    class Meta:
        verbose_name = "règles de réservation"
        verbose_name_plural = "règles de réservation"

    def __str__(self) -> str:
        return "Règles de réservation"

    @classmethod
    def current(cls) -> "BookingPolicy":
        policy, _ = cls.objects.get_or_create(pk=1)
        return policy


class MeetingFormat(models.Model):
    """Format de rendez-vous proposé au visiteur (maquettes/project/Reservation.dc.html)."""

    class Code(models.TextChoices):
        VISIO = "visio", "Visioconférence"
        WHATSAPP = "whatsapp", "Appel WhatsApp"
        TELEPHONE = "telephone", "Appel téléphonique"
        RENCONTRE = "rencontre", "Rencontre"

    code = models.CharField("code", max_length=20, choices=Code.choices, unique=True)
    name = models.CharField("nom", max_length=80)
    description = models.CharField("description", max_length=200, blank=True)
    duration_minutes = models.PositiveSmallIntegerField("durée (minutes)", default=30)
    requires_confirmation = models.BooleanField(
        "confirmation par l'équipe",
        default=False,
        help_text="Le rendez-vous reste « demandé » jusqu'à confirmation.",
    )
    needs_phone = models.BooleanField("numéro de téléphone demandé", default=False)
    active = models.BooleanField("proposé", default=True)
    order = models.PositiveSmallIntegerField("ordre", default=0)

    class Meta:
        verbose_name = "format de rendez-vous"
        verbose_name_plural = "formats de rendez-vous"
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return self.name

    @property
    def duration(self) -> timedelta:
        return timedelta(minutes=self.duration_minutes)


class Weekday(models.IntegerChoices):
    LUNDI = 0, "Lundi"
    MARDI = 1, "Mardi"
    MERCREDI = 2, "Mercredi"
    JEUDI = 3, "Jeudi"
    VENDREDI = 4, "Vendredi"
    SAMEDI = 5, "Samedi"
    DIMANCHE = 6, "Dimanche"


class AvailabilityRule(models.Model):
    """Plage récurrente pendant laquelle un membre de l'équipe reçoit des rendez-vous."""

    host = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="membre de l'équipe",
        on_delete=models.CASCADE,
        related_name="availability_rules",
        limit_choices_to={"is_staff": True},
    )
    weekday = models.PositiveSmallIntegerField("jour", choices=Weekday.choices)
    start_time = models.TimeField("de")
    end_time = models.TimeField("à")
    formats = models.ManyToManyField(MeetingFormat, verbose_name="formats", related_name="rules")

    class Meta:
        verbose_name = "disponibilité"
        verbose_name_plural = "disponibilités"
        ordering = ["host", "weekday", "start_time"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_time__gt=models.F("start_time")), name="regle_fin_apres_debut"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.get_weekday_display()} {self.start_time:%H:%M}-{self.end_time:%H:%M}"


class AvailabilityException(models.Model):
    """Absence ou créneau bloqué. Sans membre précisé, elle s'applique à toute l'équipe."""

    host = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="membre de l'équipe",
        on_delete=models.CASCADE,
        related_name="availability_exceptions",
        limit_choices_to={"is_staff": True},
        null=True,
        blank=True,
        help_text="Laisser vide pour toute l'équipe (jour férié, fermeture).",
    )
    start = models.DateTimeField("début")
    end = models.DateTimeField("fin")
    reason = models.CharField("motif", max_length=200, blank=True)

    class Meta:
        verbose_name = "exception de disponibilité"
        verbose_name_plural = "exceptions de disponibilité"
        ordering = ["start"]
        constraints = [
            models.CheckConstraint(condition=Q(end__gt=models.F("start")), name="exception_fin_apres_debut"),
        ]

    def __str__(self) -> str:
        return self.reason or f"Exception du {self.start:%d/%m/%Y}"


class Appointment(models.Model):
    class Status(models.TextChoices):
        DEMANDE = "demande", "Demandé"
        CONFIRME = "confirme", "Confirmé"
        REPORTE = "reporte", "Reporté"
        ANNULE = "annule", "Annulé"
        HONORE = "honore", "Honoré"
        ABSENT = "absent", "Absent"

    # Statuts qui occupent l'agenda.
    ACTIVE = (Status.DEMANDE, Status.CONFIRME, Status.REPORTE)

    public_id = models.UUIDField("identifiant public", default=uuid.uuid4, unique=True, editable=False)
    visitor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="visiteur",
        on_delete=models.CASCADE,
        related_name="appointments",
    )
    host = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="membre de l'équipe",
        on_delete=models.PROTECT,
        related_name="hosted_appointments",
        limit_choices_to={"is_staff": True},
    )
    format = models.ForeignKey(MeetingFormat, verbose_name="format", on_delete=models.PROTECT)
    start = models.DateTimeField("début")
    end = models.DateTimeField("fin")
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.CONFIRME)
    project = models.TextField("projet", blank=True)
    phone = models.CharField("téléphone", max_length=32, blank=True)
    lead = models.ForeignKey(
        "leads.Lead",
        verbose_name="prospect",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="appointments",
    )
    meet_url = models.URLField("lien de la visio", blank=True)
    google_event_id = models.CharField("événement Google Agenda", max_length=200, blank=True)
    cancel_reason = models.CharField("motif d'annulation", max_length=300, blank=True)
    # Numéro de version de l'invitation .ics : augmente à chaque report ou annulation.
    sequence = models.PositiveIntegerField("version de l'invitation", default=0, editable=False)
    created_at = models.DateTimeField("créé le", auto_now_add=True)
    updated_at = models.DateTimeField("modifié le", auto_now=True)

    class Meta:
        verbose_name = "rendez-vous"
        verbose_name_plural = "rendez-vous"
        ordering = ["-start"]
        constraints = [
            models.CheckConstraint(condition=Q(end__gt=models.F("start")), name="rdv_fin_apres_debut"),
            # Deux rendez-vous actifs ne se chevauchent jamais pour un même membre de l'équipe.
            ExclusionConstraint(
                name="rdv_sans_chevauchement",
                expressions=[
                    (TsTzRange("start", "end", RangeBoundary()), RangeOperators.OVERLAPS),
                    ("host", RangeOperators.EQUAL),
                ],
                condition=Q(status__in=["demande", "confirme", "reporte"]),
            ),
        ]

    def __str__(self) -> str:
        return f"{self.format} le {self.start:%d/%m/%Y %H:%M} UTC ({self.visitor})"

    @property
    def is_active(self) -> bool:
        return self.status in self.ACTIVE


class SlotHold(models.Model):
    """Créneau bloqué quelques minutes pendant que le visiteur confirme."""

    host = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    visitor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="slot_holds")
    start = models.DateTimeField()
    end = models.DateTimeField()
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        verbose_name = "blocage de créneau"
        verbose_name_plural = "blocages de créneau"

    def __str__(self) -> str:
        return f"Blocage du {self.start:%d/%m %H:%M}"
