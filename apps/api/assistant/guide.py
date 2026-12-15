"""
Mode guidé : les réponses à choix de la maquette (maquettes/project/Assistant.dc.html), sans modèle.
Sert quand la clé manque, quand le plafond mensuel est atteint ou quand le modèle ne répond pas.
"""

from __future__ import annotations

from .catalog import SECTEURS, solution_card
from .models import Conversation
from .prompts import GREETING_QUESTION
from .tools import team_card

WHATSAPP = [("beaucoup", "Oui, beaucoup"), ("un_peu", "Un peu"), ("non", "Non")]


def _choices(items: list[tuple[str, str]]) -> dict:
    return {"type": "choix", "items": [{"label": label, "value": value} for value, label in items]}


def sector_question() -> tuple[str, list[dict]]:
    items = [(f"secteur:{key}", label) for key, (label, _) in SECTEURS.items()]
    return GREETING_QUESTION, [_choices(items)]


def _next_choices() -> dict:
    return {
        "type": "choix",
        "items": [
            {"label": "Choisir un créneau", "value": "reserver", "href": "/reserver"},
            {"label": "Parler à un humain maintenant", "value": "equipe"},
        ],
    }


def answer(conversation: Conversation, choice: str) -> list[tuple[str, list[dict]]]:
    """Réponse(s) de l'assistant au choix du visiteur. Met à jour l'état du mode guidé."""
    state = dict(conversation.guide_state or {})
    replies: list[tuple[str, list[dict]]] = []

    if choice.startswith("secteur:") and choice.removeprefix("secteur:") in SECTEURS:
        key = choice.removeprefix("secteur:")
        state.update(secteur=key, etape="whatsapp")
        conversation.sector = key
        replies.append(
            (
                "Compris. Vos clients vous écrivent-ils aussi sur WhatsApp ?",
                [_choices([(f"whatsapp:{v}", label) for v, label in WHATSAPP])],
            )
        )
    elif choice.startswith("whatsapp:") and state.get("secteur"):
        value = choice.removeprefix("whatsapp:")
        state.update(whatsapp=value, etape="proposition")
        _, slug = SECTEURS[state["secteur"]]
        extra = "réponses WhatsApp" if value in {"beaucoup", "un_peu"} else ""
        replies.append(("Alors voici ce que je vous propose :", [solution_card(slug, extra)]))
        replies.append(("On en parle avec l'équipe ? Je joins ce résumé à votre demande.", [_next_choices()]))
    elif choice == "equipe":
        state["etape"] = "equipe"
        replies.append(("L'équipe est prévenue. Vous pouvez aussi la joindre directement :", [team_card()]))
    else:
        text, cards = sector_question()
        replies.append(("Choisissez une réponse ci-dessous. " + text, cards))

    conversation.guide_state = state
    return replies


def summary(conversation: Conversation) -> str:
    """Résumé sans modèle, à partir des choix du visiteur."""
    state = conversation.guide_state or {}
    parts = []
    if state.get("secteur") in SECTEURS:
        label, slug = SECTEURS[state["secteur"]]
        parts.append(f"Métier : {label.lower()}")
        from .catalog import SOLUTIONS

        parts.append(f"solution évoquée : {SOLUTIONS[slug]['title'].lower()}")
    whatsapp = dict(WHATSAPP).get(state.get("whatsapp", ""))
    if whatsapp:
        parts.append(f"clients sur WhatsApp : {whatsapp.lower()}")
    if conversation.handoff:
        parts.append("demande à parler à l'équipe")
    return " · ".join(parts) or "Conversation en mode guidé sans choix enregistré."
