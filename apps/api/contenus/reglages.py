"""Lecture des réglages du site pour l'API publique et pour le reste du backend."""

from __future__ import annotations

from decimal import Decimal

from django.conf import settings

from .models import Coordonnees, Identite, InformationsLegales, Notifications, Referencement, SuiviMarketing


def _url(field) -> str:
    return field.url if field else ""


def public() -> dict:
    """Réglages affichés par le site. Rien de secret, rien de réservé à l'équipe."""
    ident = Identite.charger()
    coord = Coordonnees.charger()
    legal = InformationsLegales.charger()
    seo = Referencement.charger()
    return {
        "identite": {
            "nom": ident.nom,
            "slogan": ident.slogan,
            "logo": _url(ident.logo),
            "favicon": _url(ident.favicon),
            "image_partage": _url(ident.image_partage),
        },
        "coordonnees": {
            "email": coord.email,
            "telephone": coord.telephone,
            "whatsapp": coord.whatsapp,
            "ville": coord.ville,
            "adresse": coord.adresse,
            "horaires": coord.horaires,
            "reseaux": {r: getattr(coord, r) for r in Coordonnees.RESEAUX if getattr(coord, r)},
        },
        "legal": {
            "raison_sociale": legal.raison_sociale,
            "forme_juridique": legal.forme_juridique,
            "capital": legal.capital,
            "siege": legal.siege,
            "immatriculation": legal.immatriculation,
            "identifiant_fiscal": legal.identifiant_fiscal,
            "directeur_publication": legal.directeur_publication,
            "hebergeur": legal.hebergeur,
        },
        "referencement": {
            "indexation": seo.indexation,
            "google_verification": seo.google_verification,
            "bing_verification": seo.bing_verification,
        },
        "suivi": SuiviMarketing.charger().configuration(),
    }


def nom() -> str:
    return Identite.charger().nom or "CyrSoftLab"


def whatsapp() -> str:
    """Numéro WhatsApp de l'équipe : réglage de l'admin, sinon CONTACT_WHATSAPP."""
    return Coordonnees.charger().whatsapp or settings.CONTACT_WHATSAPP or ""


def email_alertes() -> str:
    return Notifications.charger().email_alertes or settings.TEAM_ALERT_EMAIL or ""


def budget_assistant() -> Decimal | None:
    """Plafond mensuel : réglage de l'admin, sinon LLM_BUDGET_MENSUEL. None : pas de plafond."""
    valeur = Notifications.charger().budget_assistant
    if valeur is not None:
        return valeur
    raw = (settings.LLM_BUDGET_MENSUEL or "").strip().replace(",", ".")
    try:
        return Decimal(raw) if raw else None
    except ArithmeticError:
        return None
