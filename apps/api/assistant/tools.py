"""Outils de l'assistant : définitions envoyées au modèle et exécution côté serveur."""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.utils import timezone

from booking import slots
from booking.models import BookingPolicy, MeetingFormat
from leads.models import Lead, Note, Plan

from .catalog import SECTEURS, SOLUTIONS, solution_card
from .models import Conversation, Message

logger = logging.getLogger(__name__)

JOURS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."]
MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]


def _tool(name: str, description: str, properties: dict, required: list[str] | None = None) -> dict:
    return {
        "name": name,
        "description": description,
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": properties,
            "required": required if required is not None else list(properties),
            "additionalProperties": False,
        },
    }


# Ordre fixe : la liste fait partie du préfixe mis en cache.
TOOLS = [
    _tool(
        "presenter_solution",
        "Affiche au visiteur la carte d'une solution de CyrSoftLab (titre, bénéfice, lien vers sa page). "
        "À utiliser quand tu recommandes une solution.",
        {
            "solution": {"type": "string", "enum": list(SOLUTIONS)},
            "complement": {
                "type": "string",
                "description": "Outil ajouté au titre, par exemple « réponses WhatsApp ». Vide sinon.",
            },
        },
    ),
    _tool(
        "creneaux_libres",
        "Donne les prochains créneaux libres de l'équipe pour un format de premier échange et les affiche "
        "au visiteur. Ne jamais citer un créneau sans cet outil.",
        {"format": {"type": "string", "enum": ["visio", "whatsapp", "telephone", "rencontre"]}},
    ),
    _tool(
        "proposer_reservation",
        "Affiche le bouton pour réserver un premier échange sur le site (choix du format et du créneau).",
        {},
    ),
    _tool(
        "parler_a_l_equipe",
        "Le visiteur veut parler à un humain : prévient l'équipe avec le résumé et lui affiche comment la "
        "joindre.",
        {},
    ),
    _tool(
        "enregistrer_prospect",
        "Enregistre le visiteur comme prospect pour que l'équipe le recontacte. Seulement si le visiteur a "
        "écrit lui-même son adresse e-mail et accepte d'être recontacté.",
        {
            "email": {"type": "string"},
            "prenom": {"type": "string", "description": "Vide si inconnu."},
            "entreprise": {"type": "string", "description": "Vide si inconnue."},
            "secteur": {"type": "string", "enum": [*SECTEURS, "inconnu"]},
            "besoin": {"type": "string", "description": "Le besoin, avec les mots du visiteur."},
        },
    ),
    _tool(
        "proposer_choix",
        "Affiche 2 à 4 réponses courtes que le visiteur peut toucher au lieu d'écrire.",
        {"choix": {"type": "array", "items": {"type": "string"}}},
    ),
]


@dataclass
class ToolOutcome:
    result: str
    cards: list[dict] = field(default_factory=list)
    is_error: bool = False


def team_card() -> dict:
    number = re.sub(r"\D", "", settings.CONTACT_WHATSAPP or "")
    return {
        "type": "equipe",
        "title": "Parler à l'équipe",
        "whatsapp": f"https://wa.me/{number}" if number else "",
        "href": "/reserver",
    }


def _slot_label(start, tz: ZoneInfo) -> str:
    local = start.astimezone(tz)
    return f"{JOURS[local.weekday()]} {local.day} {MOIS[local.month - 1]} · {local:%H:%M}"


def _visitor_wrote(conversation: Conversation, email: str) -> bool:
    texts = conversation.messages.filter(role=Message.Role.VISITEUR).values_list("text", flat=True)
    return any(email.lower() in t.lower() for t in texts)


def _save_lead(conversation: Conversation, data: dict) -> ToolOutcome:
    email = (data.get("email") or "").strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return ToolOutcome("Adresse e-mail invalide : demande au visiteur de la vérifier.", is_error=True)
    if not _visitor_wrote(conversation, email):
        return ToolOutcome(
            "Refusé : le visiteur n'a pas écrit cette adresse. Demande-lui son e-mail.", is_error=True
        )
    User = get_user_model()
    with transaction.atomic():
        user = User.objects.filter(email__iexact=email).first() or User.objects.create_user(email=email)
        changed = []
        for attr, key in (("first_name", "prenom"), ("company", "entreprise")):
            value = (data.get(key) or "").strip()[:150]
            if value and not getattr(user, attr):
                setattr(user, attr, value)
                changed.append(attr)
        if changed:
            user.save(update_fields=changed)
        need = (data.get("besoin") or "").strip()[:1000]
        sector = data.get("secteur") if data.get("secteur") in SECTEURS else ""
        lead = conversation.lead or (
            Lead.objects.filter(user=user, source=Lead.Source.ASSISTANT, status__in=Lead.OPEN).first()
        )
        if lead is None:
            plan = Plan.objects.create(user=user, sector=sector, tools=[]) if sector else None
            lead = Lead.objects.create(user=user, need=need, source=Lead.Source.ASSISTANT, plan=plan)
            Note.objects.create(lead=lead, text="Prospect enregistré par l'assistant du site.")
        elif need and need not in lead.need:
            lead.need = f"{lead.need}\n{need}".strip()
            lead.save(update_fields=["need", "updated_at"])
        conversation.lead = lead
        conversation.sector = conversation.sector or sector
        conversation.save(update_fields=["lead", "sector", "updated_at"])
    from .tasks import summarize

    transaction.on_commit(lambda: summarize.delay(conversation.pk, "prospect"))
    return ToolOutcome("Prospect enregistré : l'équipe a les coordonnées et recevra le résumé.")


def run(conversation: Conversation, name: str, data: dict) -> ToolOutcome:
    """Exécute un outil. Une erreur devient un résultat d'erreur pour le modèle, jamais une exception."""
    try:
        if name == "presenter_solution":
            slug = data.get("solution")
            if slug not in SOLUTIONS:
                return ToolOutcome("Solution inconnue.", is_error=True)
            card = solution_card(slug, (data.get("complement") or "").strip()[:60])
            return ToolOutcome(f"Carte affichée : {card['title']}.", [card])

        if name == "creneaux_libres":
            fmt = MeetingFormat.objects.filter(code=data.get("format"), active=True).first()
            if fmt is None:
                return ToolOutcome("Ce format n'est pas proposé en ce moment.", is_error=True)
            policy = BookingPolicy.current()
            tz = ZoneInfo(policy.timezone)
            found = slots.free_slots(fmt, timezone.localdate(timezone=tz), policy.horizon_days + 1)[:5]
            if not found:
                return ToolOutcome("Aucun créneau libre dans la période réservable.", [team_card()])
            labels = [_slot_label(s.start, tz) for s in found]
            card = {"type": "creneaux", "title": f"Prochains créneaux · {fmt.name}", "items": labels,
                    "href": "/reserver"}  # fmt: skip
            note = " (à confirmer par l'équipe)" if fmt.requires_confirmation else ""
            return ToolOutcome(f"Créneaux affichés (heure de Lomé){note} : " + " ; ".join(labels), [card])

        if name == "proposer_reservation":
            card = {"type": "reservation", "title": "Réserver un échange", "href": "/reserver"}
            return ToolOutcome("Bouton de réservation affiché.", [card])

        if name == "parler_a_l_equipe":
            if not conversation.handoff:
                conversation.handoff = True
                conversation.save(update_fields=["handoff", "updated_at"])
                from .tasks import summarize

                transaction.on_commit(lambda: summarize.delay(conversation.pk, "equipe"))
            return ToolOutcome("L'équipe est prévenue ; ses coordonnées sont affichées.", [team_card()])

        if name == "enregistrer_prospect":
            return _save_lead(conversation, data)

        if name == "proposer_choix":
            items = [str(c).strip()[:60] for c in (data.get("choix") or []) if str(c).strip()][:4]
            if len(items) < 2:
                return ToolOutcome("Il faut au moins deux choix.", is_error=True)
            card = {"type": "choix", "items": [{"label": c, "value": c} for c in items]}
            return ToolOutcome("Choix affichés.", [card])
    except Exception:
        logger.exception("Outil %s en échec (conversation %s).", name, conversation.pk)
        return ToolOutcome("L'outil a échoué. Propose de parler à l'équipe.", is_error=True)
    return ToolOutcome(f"Outil inconnu : {name}.", is_error=True)
