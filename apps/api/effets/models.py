import re

from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.utils import timezone

from .registry import CHOICES, KINDS

HEX = RegexValidator(r"^#[0-9A-Fa-f]{6}$", "Couleur au format #RRGGBB (par exemple #FFFFFF).")


def _range(low: float, high: float):
    return [MinValueValidator(low), MaxValueValidator(high)]


class SeasonalEffect(models.Model):
    """Réglages d'un effet saisonnier. Une ligne par type d'effet (voir registry.py), créée par migration."""

    class Intensity(models.TextChoices):
        LEGERE = "legere", "Légère"
        MOYENNE = "moyenne", "Moyenne"
        FORTE = "forte", "Forte"

    kind = models.CharField("effet", max_length=32, choices=CHOICES, unique=True, editable=False)
    enabled = models.BooleanField(
        "effet activé",
        default=False,
        help_text=(
            "Désactivé par défaut. Une fois activé, il apparaît sur le site en une à deux minutes, "
            "sans déploiement."
        ),
    )

    intensity = models.CharField(
        "intensité",
        max_length=8,
        choices=Intensity,
        default=Intensity.MOYENNE,
        help_text="Nombre de base de flocons par écran ; la densité l'ajuste.",
    )
    density_pct = models.PositiveSmallIntegerField(
        "densité (%)",
        default=100,
        validators=_range(25, 200),
        help_text="100 = valeur de l'intensité choisie.",
    )
    max_particles = models.PositiveSmallIntegerField(
        "quantité maximale de flocons",
        default=250,
        validators=_range(20, 600),
        help_text="Plafond absolu, même sur un très grand écran.",
    )

    size_min = models.FloatField("taille minimale (px)", default=2.0, validators=_range(0.5, 24))
    size_max = models.FloatField("taille maximale (px)", default=6.0, validators=_range(0.5, 24))
    speed_pct = models.PositiveSmallIntegerField(
        "vitesse de chute (%)",
        default=100,
        validators=_range(20, 300),
        help_text="100 = chute lente et régulière.",
    )
    opacity_pct = models.PositiveSmallIntegerField(
        "opacité maximale (%)",
        default=80,
        validators=_range(5, 100),
        help_text="Les flocons du fond sont plus transparents que ceux du premier plan.",
    )
    color_night = models.CharField(
        "couleur en mode Nuit",
        max_length=7,
        blank=True,
        validators=[HEX],
        help_text="Vide : couleur du texte du thème Nuit.",
    )
    color_day = models.CharField(
        "couleur en mode Jour",
        max_length=7,
        blank=True,
        validators=[HEX],
        help_text="Vide : gris chaud du thème Jour. Un blanc pur serait invisible sur le fond clair.",
    )
    wind_pct = models.PositiveSmallIntegerField(
        "intensité du vent (%)", default=30, validators=_range(0, 100), help_text="0 : chute verticale."
    )

    on_mobile = models.BooleanField("mobile", default=True)
    on_tablet = models.BooleanField("tablette", default=True)
    on_desktop = models.BooleanField("ordinateur", default=True)

    all_pages = models.BooleanField("tout le site", default=True)
    pages = models.TextField(
        "pages concernées",
        blank=True,
        help_text=(
            "Une adresse par ligne, par exemple /solutions. Elle couvre aussi les pages en dessous. "
            "« / » désigne l'accueil seul."
        ),
    )

    start_at = models.DateTimeField("début", null=True, blank=True, help_text="Vide : dès l'activation.")
    end_at = models.DateTimeField("fin", null=True, blank=True, help_text="Vide : jusqu'à la désactivation.")

    updated_at = models.DateTimeField("modifié le", auto_now=True)

    class Meta:
        verbose_name = "effet saisonnier"
        verbose_name_plural = "effets saisonniers"
        ordering = ["kind"]

    def __str__(self) -> str:
        return self.label

    @property
    def label(self) -> str:
        kind = KINDS.get(self.kind)
        return kind.label if kind else self.kind

    # --- Validation ---------------------------------------------------------------------------------

    def page_list(self) -> list[str]:
        """Adresses saisies, normalisées : « solutions/ » devient « /solutions »."""
        out: list[str] = []
        for raw in re.split(r"[\n,;]+", self.pages or ""):
            line = raw.strip()
            if not line:
                continue
            path = "/" + line.strip("/")
            if path not in out:
                out.append(path)
        return out

    def clean(self):
        errors: dict[str, str] = {}
        if self.size_min is not None and self.size_max is not None and self.size_min > self.size_max:
            errors["size_max"] = "La taille maximale doit être supérieure ou égale à la taille minimale."
        if self.start_at and self.end_at and self.end_at <= self.start_at:
            errors["end_at"] = "La fin doit être postérieure au début."
        if not (self.on_mobile or self.on_tablet or self.on_desktop):
            errors["on_desktop"] = "Choisissez au moins un type d'appareil."
        if not self.all_pages and not self.page_list():
            errors["pages"] = "Indiquez au moins une page, ou cochez « tout le site »."
        if errors:
            raise ValidationError(errors)

    # --- Calendrier ---------------------------------------------------------------------------------

    def schedule_state(self, now=None) -> str:
        """« off », « actif », « programme » (début à venir) ou « termine »."""
        now = now or timezone.now()
        if not self.enabled:
            return "off"
        if self.end_at and now >= self.end_at:
            return "termine"
        if self.start_at and now < self.start_at:
            return "programme"
        return "actif"

    # --- Réinitialisation ---------------------------------------------------------------------------

    def reset_to_defaults(self) -> None:
        """Remet tous les réglages aux valeurs par défaut (l'effet repasse en « désactivé »)."""
        overrides = KINDS[self.kind].defaults if self.kind in KINDS else {}
        for f in self._meta.concrete_fields:
            if f.name in {"id", "kind", "updated_at"}:
                continue
            value = overrides[f.name] if f.name in overrides else f.get_default()
            setattr(self, f.name, value)
        self.save()

    # --- API publique -------------------------------------------------------------------------------

    def _device_flags(self):
        return [("mobile", self.on_mobile), ("tablet", self.on_tablet), ("desktop", self.on_desktop)]

    def public_config(self) -> dict:
        return {
            "kind": self.kind,
            "intensity": self.intensity,
            "densityPct": self.density_pct,
            "maxParticles": self.max_particles,
            "sizeMin": self.size_min,
            "sizeMax": self.size_max,
            "speedPct": self.speed_pct,
            "opacityPct": self.opacity_pct,
            "colorNight": self.color_night,
            "colorDay": self.color_day,
            "windPct": self.wind_pct,
            "devices": [d for d, on in self._device_flags() if on],
            "pages": None if self.all_pages else self.page_list(),
            "start": self.start_at.isoformat() if self.start_at else None,
            "end": self.end_at.isoformat() if self.end_at else None,
        }
