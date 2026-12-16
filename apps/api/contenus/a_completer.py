"""
Ce qui manque avant le lancement : réglages du site encore vides et services pas encore configurés.
Les services sont seulement constatés (configuré ou non) : aucune valeur secrète n'est lue ni affichée.
"""

from __future__ import annotations

from dataclasses import dataclass

from django.conf import settings
from django.urls import reverse

OBLIGATOIRE = "obligatoire"
RECOMMANDE = "recommandé"


@dataclass
class Point:
    categorie: str
    libelle: str
    fait: bool
    niveau: str
    lien: str = ""
    aide: str = ""


def _fiche(model) -> str:
    return reverse(f"admin:contenus_{model._meta.model_name}_change", args=[1])


def points() -> list[Point]:
    from agenda.models import GoogleAccount
    from booking.models import AvailabilityRule

    from .models import Coordonnees, Identite, InformationsLegales, Notifications, Referencement, Texte

    ident, coord, legal = Identite.charger(), Coordonnees.charger(), InformationsLegales.charger()
    notif, seo = Notifications.charger(), Referencement.charger()
    cgu = Texte.objects.filter(cle="conditions.corps").first()

    def champ(cat, obj, nom, niveau, aide=""):
        f = obj._meta.get_field(nom)
        return Point(
            cat, str(f.verbose_name).capitalize(), bool(getattr(obj, nom)), niveau, _fiche(type(obj)), aide
        )

    site = "Site"
    legaux = "Informations légales"
    out = [
        champ(site, ident, "nom", OBLIGATOIRE),
        champ(site, ident, "favicon", RECOMMANDE),
        champ(site, ident, "image_partage", RECOMMANDE),
        champ(site, ident, "logo", RECOMMANDE, "Sans logo, le nom s'affiche en toutes lettres."),
        champ(site, coord, "email", OBLIGATOIRE),
        champ(
            site, coord, "whatsapp", RECOMMANDE, "Bouton WhatsApp du site et carte « équipe » de l'assistant."
        ),
        champ(site, coord, "telephone", RECOMMANDE),
        champ(site, coord, "ville", RECOMMANDE),
        Point(
            site,
            "Au moins un réseau social",
            any(getattr(coord, r) for r in Coordonnees.RESEAUX),
            RECOMMANDE,
            _fiche(Coordonnees),
        ),
        champ(site, notif, "email_alertes", RECOMMANDE),
        Point(
            site,
            "Site visible dans les moteurs de recherche",
            seo.indexation,
            OBLIGATOIRE,
            _fiche(Referencement),
            "À cocher le jour de l'ouverture.",
        ),
        champ(legaux, legal, "raison_sociale", OBLIGATOIRE),
        champ(legaux, legal, "forme_juridique", OBLIGATOIRE),
        champ(legaux, legal, "siege", OBLIGATOIRE),
        champ(legaux, legal, "immatriculation", OBLIGATOIRE),
        champ(legaux, legal, "identifiant_fiscal", RECOMMANDE),
        champ(legaux, legal, "directeur_publication", OBLIGATOIRE),
        champ(legaux, legal, "hebergeur", OBLIGATOIRE),
        Point(
            legaux,
            "Conditions générales rédigées",
            bool(cgu and cgu.valeur.strip()),
            RECOMMANDE,
            reverse("admin:contenus_texte_change", args=[cgu.pk]) if cgu else "",
            "La page /conditions-generales n'apparaît qu'une fois le texte saisi.",
        ),
    ]

    services = "Services (configuration du serveur)"
    smtp = settings.EMAIL_BACKEND.endswith("smtp.EmailBackend") and bool(settings.EMAIL_HOST)
    out += [
        Point(
            services, "Envoi des e-mails (SMTP)", smtp, OBLIGATOIRE, aide="Variables SMTP_* du fichier .env."
        ),
        Point(
            services,
            "Adresse d'expéditeur des e-mails",
            bool(settings.DEFAULT_FROM_EMAIL) and "localhost" not in settings.DEFAULT_FROM_EMAIL,
            OBLIGATOIRE,
            aide="DEFAULT_FROM_EMAIL du fichier .env.",
        ),
        Point(
            services,
            "Adresse publique du site en HTTPS",
            settings.SITE_URL.startswith("https://"),
            OBLIGATOIRE,
            aide="SITE_URL du fichier .env.",
        ),
        Point(
            services,
            "Horaires de rendez-vous",
            AvailabilityRule.objects.exists(),
            OBLIGATOIRE,
            reverse("admin:booking_availabilityrule_changelist"),
        ),
        Point(
            services,
            "Google Agenda connecté",
            GoogleAccount.objects.exclude(refresh_token_encrypted="").exists(),
            RECOMMANDE,
            reverse("admin:agenda_googleaccount_changelist"),
            "Sans Google Agenda, pas de lien Meet ni de lecture des occupations.",
        ),
        Point(
            services,
            "Assistant IA (clé de l'API)",
            bool(settings.LLM_API_KEY),
            RECOMMANDE,
            aide="LLM_API_KEY du fichier .env. Sans clé, l'assistant fonctionne en mode guidé.",
        ),
        Point(
            services,
            "Suivi des erreurs (GlitchTip)",
            bool(settings.SENTRY_DSN),
            RECOMMANDE,
            aide="SENTRY_DSN du fichier .env.",
        ),
        Point(
            services,
            "Rafraîchissement immédiat du site",
            bool(settings.WEB_INTERNAL_URL and settings.REVALIDATION_SECRET),
            RECOMMANDE,
            aide="REVALIDATION_SECRET du fichier .env. Sans lui, une modification apparaît en 5 minutes "
            "au plus.",
        ),
    ]
    return out


def manquants(niveau: str | None = None) -> int:
    return sum(1 for p in points() if not p.fait and (niveau is None or p.niveau == niveau))
