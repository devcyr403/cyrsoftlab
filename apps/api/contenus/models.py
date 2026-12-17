"""
Réglages et textes du site public, modifiables par l'administrateur (rubrique « Site » de l'admin).

Les réglages sont des fiches uniques par catégorie (une seule ligne, clé 1). Les textes du site sont une ligne
par texte visible, créée à partir des textes d'origine exportés par le site (textes_par_defaut.json).
Aucun secret ici : clés d'API, SMTP et mots de passe restent dans l'environnement du serveur.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator, RegexValidator
from django.db import models
from django.utils.deconstruct import deconstructible

# ---------- Contrôles des champs ----------

whatsapp_validator = RegexValidator(
    r"^\+?[0-9 ]{8,20}$",
    "Numéro au format international, chiffres seulement (exemple : +228 90 00 00 00).",
)
telephone_validator = RegexValidator(
    r"^\+?[0-9 ().-]{6,25}$",
    "Chiffres, espaces et + seulement (exemple : +228 22 00 00 00).",
)


@deconstructible
class TailleMax:
    def __init__(self, ko: int):
        self.ko = ko

    def __call__(self, fichier) -> None:
        if fichier and fichier.size > self.ko * 1024:
            raise ValidationError(f"Fichier trop lourd : {self.ko} Ko au plus.")

    def __eq__(self, other) -> bool:
        return isinstance(other, TailleMax) and other.ko == self.ko


@deconstructible
class Dimensions:
    def __init__(self, min_w: int, min_h: int, carre: bool = False):
        self.min_w, self.min_h, self.carre = min_w, min_h, carre

    def __call__(self, fichier) -> None:
        from PIL import Image, UnidentifiedImageError

        try:
            fichier.seek(0)
            with Image.open(fichier) as img:
                w, h = img.size
        except (UnidentifiedImageError, OSError) as exc:
            raise ValidationError("Image illisible.") from exc
        finally:
            fichier.seek(0)
        if w < self.min_w or h < self.min_h:
            raise ValidationError(
                f"Image trop petite : {self.min_w} × {self.min_h} pixels au moins (reçu : {w} × {h})."
            )
        if self.carre and w != h:
            raise ValidationError(f"L'image doit être carrée (reçu : {w} × {h}).")

    def __eq__(self, other) -> bool:
        return isinstance(other, Dimensions) and (other.min_w, other.min_h, other.carre) == (
            self.min_w,
            self.min_h,
            self.carre,
        )


class Unique(models.Model):
    """Fiche unique : toujours la ligne 1, créée à la première lecture."""

    updated_at = models.DateTimeField("modifié le", auto_now=True)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        return (0, {})

    @classmethod
    def charger(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


# ---------- Réglages ----------


class Identite(Unique):
    nom = models.CharField(
        "nom affiché",
        max_length=60,
        default="CyrSoftLab",
        help_text="Nom de l'entreprise dans l'en-tête, le pied de page et les e-mails.",
    )
    slogan = models.CharField(
        "slogan",
        max_length=120,
        default="Solutions numériques sur mesure, de l'idée au lancement.",
        help_text="Phrase courte sous le nom, dans le pied de page.",
    )
    logo = models.ImageField(
        "logo",
        upload_to="site/",
        blank=True,
        validators=[
            FileExtensionValidator(["png", "webp", "jpg", "jpeg"]),
            TailleMax(500),
            Dimensions(120, 32),
        ],
        help_text="Facultatif. PNG ou WebP à fond transparent, 120 × 32 pixels au moins, 500 Ko au plus. "
        "Sans logo, le nom s'affiche en toutes lettres (police du site).",
    )
    favicon = models.ImageField(
        "icône de l'onglet (favicon)",
        upload_to="site/",
        blank=True,
        validators=[FileExtensionValidator(["png"]), TailleMax(200), Dimensions(48, 48, carre=True)],
        help_text="PNG carré, 192 × 192 pixels conseillés (48 × 48 au moins), 200 Ko au plus.",
    )
    image_partage = models.ImageField(
        "image de partage",
        upload_to="site/",
        blank=True,
        validators=[
            FileExtensionValidator(["png", "jpg", "jpeg", "webp"]),
            TailleMax(1024),
            Dimensions(1200, 630),
        ],
        help_text="Image affichée quand un lien du site est partagé (WhatsApp, Facebook, LinkedIn). "
        "1200 × 630 pixels, 1 Mo au plus.",
    )

    class Meta:
        verbose_name = "identité et images"
        verbose_name_plural = "identité et images"

    def __str__(self) -> str:
        return "Identité et images"


class Coordonnees(Unique):
    email = models.EmailField(
        "e-mail de contact", blank=True, help_text="Affiché sur le site. Exemple : contact@cyrsoftlab.com"
    )
    telephone = models.CharField(
        "téléphone",
        max_length=25,
        blank=True,
        validators=[telephone_validator],
        help_text="Exemple : +228 22 00 00 00",
    )
    whatsapp = models.CharField(
        "numéro WhatsApp",
        max_length=20,
        blank=True,
        validators=[whatsapp_validator],
        help_text="Format international. Sert au bouton « Écrire sur WhatsApp » et à l'assistant. "
        "Exemple : +228 90 00 00 00",
    )
    ville = models.CharField("ville", max_length=80, blank=True, help_text="Exemple : Lomé, Togo")
    adresse = models.CharField(
        "adresse postale",
        max_length=200,
        blank=True,
        help_text="Facultatif. Affichée dans le pied de page si renseignée.",
    )
    horaires = models.CharField(
        "horaires d'ouverture",
        max_length=120,
        blank=True,
        help_text="Facultatif, texte libre. Exemple : du lundi au vendredi, 8 h à 18 h. "
        "Les créneaux de rendez-vous se règlent dans Horaires.",
    )
    facebook = models.URLField("page Facebook", blank=True, help_text="Adresse complète, https://…")
    instagram = models.URLField("compte Instagram", blank=True)
    linkedin = models.URLField("page LinkedIn", blank=True)
    tiktok = models.URLField("compte TikTok", blank=True)
    youtube = models.URLField("chaîne YouTube", blank=True)
    x = models.URLField("compte X", blank=True)

    class Meta:
        verbose_name = "coordonnées et réseaux"
        verbose_name_plural = "coordonnées et réseaux"

    def __str__(self) -> str:
        return "Coordonnées et réseaux"

    RESEAUX = ["facebook", "instagram", "linkedin", "tiktok", "youtube", "x"]


class InformationsLegales(Unique):
    raison_sociale = models.CharField(
        "raison sociale",
        max_length=120,
        blank=True,
        help_text="Nom légal de l'entreprise. Exemple : CyrSoftLab SARL",
    )
    forme_juridique = models.CharField(
        "forme juridique",
        max_length=60,
        blank=True,
        help_text="Exemple : SARL, SARLU, entreprise individuelle",
    )
    capital = models.CharField(
        "capital social", max_length=60, blank=True, help_text="Facultatif. Exemple : 1 000 000 F CFA"
    )
    siege = models.CharField("adresse du siège", max_length=200, blank=True)
    immatriculation = models.CharField(
        "immatriculation (RCCM)", max_length=80, blank=True, help_text="Numéro au registre du commerce."
    )
    identifiant_fiscal = models.CharField("identifiant fiscal (NIF)", max_length=80, blank=True)
    directeur_publication = models.CharField(
        "directeur ou directrice de la publication", max_length=120, blank=True, help_text="Prénom et nom."
    )
    hebergeur = models.CharField(
        "hébergeur",
        max_length=200,
        blank=True,
        help_text="Nom légal et adresse de l'hébergeur du site (VPS).",
    )

    class Meta:
        verbose_name = "informations légales"
        verbose_name_plural = "informations légales"

    def __str__(self) -> str:
        return "Informations légales"


class Referencement(Unique):
    indexation = models.BooleanField(
        "visible dans les moteurs de recherche",
        default=True,
        help_text="Décocher pour demander aux moteurs de ne pas indexer le site "
        "(avant l'ouverture, par exemple).",
    )
    google_verification = models.CharField(
        "code de vérification Google Search Console",
        max_length=100,
        blank=True,
        help_text="Facultatif. Valeur « content » de la balise fournie par Google, sans la balise.",
    )
    bing_verification = models.CharField("code de vérification Bing", max_length=100, blank=True)

    class Meta:
        verbose_name = "référencement"
        verbose_name_plural = "référencement"

    def __str__(self) -> str:
        return "Référencement"


class Notifications(Unique):
    email_alertes = models.EmailField(
        "e-mail des alertes de l'équipe",
        blank=True,
        help_text="Reçoit les nouvelles réservations, annulations et résumés de l'assistant. "
        "Vide : le membre de l'équipe concerné (ou toute l'équipe pour l'assistant).",
    )
    budget_assistant = models.DecimalField(
        "plafond mensuel de l'assistant (dollars)",
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Au-delà, l'assistant passe en mode guidé jusqu'au mois suivant. Vide : pas de plafond. "
        "Exemple : 30",
    )

    class Meta:
        verbose_name = "notifications et assistant"
        verbose_name_plural = "notifications et assistant"

    def __str__(self) -> str:
        return "Notifications et assistant"


# ---------- Suivi marketing ----------

# Ces identifiants sont insérés dans des adresses de script et dans du JavaScript : les formats ci-dessous
# sont volontairement larges, mais n'admettent aucun caractère qui permettrait de sortir d'une chaîne.
# \Z (et non $) : « $ » accepterait un saut de ligne final.
FORMAT_META = RegexValidator(r"^[0-9]{10,20}\Z", "Identifiant du pixel : 10 à 20 chiffres.")
FORMAT_GA4 = RegexValidator(
    r"^G-[A-Z0-9]{6,12}\Z", "Identifiant de mesure : G- suivi de 6 à 12 lettres majuscules ou chiffres."
)
FORMAT_ADS_ID = RegexValidator(
    r"^AW-[0-9]{6,12}\Z", "Identifiant de conversion : AW- suivi de 6 à 12 chiffres."
)
FORMAT_ADS_LIBELLE = RegexValidator(
    r"^[A-Za-z0-9_-]{6,40}\Z", "Libellé : 6 à 40 lettres, chiffres, tirets ou tirets bas."
)
FORMAT_TIKTOK = RegexValidator(
    r"^[A-Z0-9]{10,30}\Z", "Identifiant du pixel : 10 à 30 lettres majuscules ou chiffres."
)


class SuiviMarketing(Unique):
    """
    Balises de suivi publicitaire et d'audience. Chaque intégration s'active séparément ; le site ne
    les charge qu'avec l'accord du visiteur. Les identifiants ne sont pas secrets (visibles dans le HTML).
    """

    meta_actif = models.BooleanField("Meta Pixel actif", default=False)
    meta_pixel_id = models.CharField(
        "identifiant du pixel Meta",
        max_length=20,
        blank=True,
        validators=[FORMAT_META],
        help_text="Dans le Gestionnaire d'événements de Meta, ouvrez votre pixel : l'identifiant est le "
        "nombre affiché sous son nom. À contrôler ensuite avec l'extension Meta Pixel Helper.",
    )
    ga4_actif = models.BooleanField("Google Analytics 4 actif", default=False)
    ga4_mesure_id = models.CharField(
        "identifiant de mesure",
        max_length=20,
        blank=True,
        validators=[FORMAT_GA4],
        help_text="Dans Google Analytics : Administration, Flux de données, votre flux web. L'identifiant "
        "commence par G-. À contrôler ensuite avec DebugView.",
    )
    ads_actif = models.BooleanField("Google Ads actif", default=False)
    ads_conversion_id = models.CharField(
        "identifiant de conversion",
        max_length=20,
        blank=True,
        validators=[FORMAT_ADS_ID],
        help_text="Dans Google Ads : Objectifs, Conversions, votre action de conversion, configuration de la "
        "balise. L'identifiant commence par AW-.",
    )
    ads_libelle = models.CharField(
        "libellé de conversion",
        max_length=40,
        blank=True,
        validators=[FORMAT_ADS_LIBELLE],
        help_text="Au même endroit : dans l'extrait fourni, le libellé suit l'identifiant dans send_to "
        "(AW-123456789/libellé). La conversion part à la confirmation d'une réservation.",
    )
    tiktok_actif = models.BooleanField("TikTok Pixel actif", default=False)
    tiktok_pixel_id = models.CharField(
        "identifiant du pixel TikTok",
        max_length=30,
        blank=True,
        validators=[FORMAT_TIKTOK],
        help_text="Dans TikTok Ads Manager : Outils, Événements, votre pixel. L'identifiant est une suite de "
        "lettres majuscules et de chiffres. À contrôler ensuite avec TikTok Pixel Helper.",
    )

    class Meta:
        verbose_name = "suivi marketing"
        verbose_name_plural = "suivi marketing"

    def __str__(self) -> str:
        return "Suivi marketing"

    def clean(self) -> None:
        requis = [
            ("meta_actif", "meta_pixel_id", "Meta Pixel"),
            ("ga4_actif", "ga4_mesure_id", "Google Analytics 4"),
            ("ads_actif", "ads_conversion_id", "Google Ads"),
            ("ads_actif", "ads_libelle", "Google Ads"),
            ("tiktok_actif", "tiktok_pixel_id", "TikTok Pixel"),
        ]
        erreurs = {
            champ: f"Obligatoire pour activer {nom}."
            for actif, champ, nom in requis
            if getattr(self, actif) and not getattr(self, champ)
        }
        if erreurs:
            raise ValidationError(erreurs)

    def configuration(self) -> dict:
        """Intégrations actives et complètes, telles que le site les lit."""
        out: dict = {}
        if self.meta_actif and self.meta_pixel_id:
            out["meta"] = {"pixel_id": self.meta_pixel_id}
        if self.ga4_actif and self.ga4_mesure_id:
            out["ga4"] = {"mesure_id": self.ga4_mesure_id}
        if self.ads_actif and self.ads_conversion_id and self.ads_libelle:
            out["ads"] = {"conversion_id": self.ads_conversion_id, "libelle": self.ads_libelle}
        if self.tiktok_actif and self.tiktok_pixel_id:
            out["tiktok"] = {"pixel_id": self.tiktok_pixel_id}
        return out


# ---------- Textes du site ----------


class Texte(models.Model):
    cle = models.CharField("clé", max_length=120, unique=True, editable=False)
    rubrique = models.CharField("rubrique", max_length=80, editable=False)
    libelle = models.CharField("texte", max_length=160, editable=False)
    ordre = models.PositiveIntegerField(default=0, editable=False)
    defaut = models.TextField("texte d'origine", editable=False)
    valeur = models.TextField("texte affiché", blank=True)
    multiligne = models.BooleanField(default=False, editable=False)
    markdown = models.BooleanField(default=False, editable=False)
    longueur_max = models.PositiveIntegerField(default=200, editable=False)
    updated_at = models.DateTimeField("modifié le", auto_now=True)

    class Meta:
        ordering = ["ordre"]
        verbose_name = "texte du site"
        verbose_name_plural = "textes du site"

    def __str__(self) -> str:
        return f"{self.rubrique} · {self.libelle}"

    @property
    def modifie(self) -> bool:
        return self.valeur.strip() != "" and self.valeur != self.defaut

    def clean(self) -> None:
        if len(self.valeur) > self.longueur_max:
            raise ValidationError(
                {
                    "valeur": f"Texte trop long : {self.longueur_max} caractères au plus "
                    f"(actuellement {len(self.valeur)})."
                }
            )
        if not self.valeur.strip() and self.defaut.strip():
            raise ValidationError(
                {"valeur": "Un texte vide n'est pas accepté : utilisez « Rétablir le texte d'origine »."}
            )
