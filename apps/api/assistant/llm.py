"""
Appels au modèle (SDK Python anthropic) : un tour de conversation avec outils, et le résumé pour l'équipe.

- Boucle d'outils écrite ici : chaque outil s'exécute dans Django, sur la conversation du visiteur.
- Historique rejoué tel quel à chaque tour (blocs de réflexion compris), jamais modifié a posteriori.
- Consignes, connaissances et outils forment un préfixe stable, mis en cache.
- Repli serveur en cas de refus pour raison de sécurité (« fallbacks »), puis message de repli si tout refuse.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from functools import cache

import anthropic
from django.conf import settings

from . import budget, tools
from .models import Conversation, Knowledge, Usage
from .prompts import RESUME, system_prompt

logger = logging.getLogger(__name__)

MAX_TOOL_ROUNDS = 5
FALLBACK_BETA = "server-side-fallback-2026-07-01"


class Unavailable(Exception):
    """Le modèle ne peut pas répondre (clé absente, plafond atteint, panne) : passer en mode guidé."""


@dataclass
class TurnResult:
    text: str
    cards: list[dict] = field(default_factory=list)


def is_configured() -> bool:
    return bool(settings.LLM_API_KEY) and settings.LLM_PROVIDER == "anthropic"


@cache
def _client(api_key: str) -> anthropic.Anthropic:
    # Délai court : un visiteur attend la réponse. Le SDK refait lui-même deux essais.
    return anthropic.Anthropic(api_key=api_key, timeout=45.0, max_retries=2)


def client() -> anthropic.Anthropic:
    return _client(settings.LLM_API_KEY)


def _dump(block) -> dict:
    return block.to_dict() if hasattr(block, "to_dict") else dict(block)


def _knowledge() -> list[tuple[str, str]]:
    return list(Knowledge.objects.filter(active=True).order_by("order", "pk").values_list("title", "body"))


def _record(conversation: Conversation | None, response, purpose: str) -> None:
    u = response.usage
    read = getattr(u, "cache_read_input_tokens", 0) or 0
    write = getattr(u, "cache_creation_input_tokens", 0) or 0
    model = getattr(response, "model", None) or settings.LLM_MODEL
    price = budget.cost(model, u.input_tokens or 0, u.output_tokens or 0, read, write)
    Usage.objects.create(
        model=model,
        purpose=purpose,
        input_tokens=u.input_tokens or 0,
        output_tokens=u.output_tokens or 0,
        cache_read_tokens=read,
        cache_write_tokens=write,
        cost=price,
    )
    if conversation is not None:
        conversation.input_tokens += u.input_tokens or 0
        conversation.output_tokens += u.output_tokens or 0
        conversation.cache_read_tokens += read
        conversation.cache_write_tokens += write
        conversation.cost += price


def _create(**kwargs):
    try:
        return client().beta.messages.create(
            model=settings.LLM_MODEL,
            betas=[FALLBACK_BETA],
            fallbacks="default",
            output_config={"effort": settings.LLM_EFFORT},
            **kwargs,
        )
    except anthropic.APIError as exc:
        logger.warning("Assistant : le modèle ne répond pas (%s).", exc.__class__.__name__)
        raise Unavailable from exc


def turn(conversation: Conversation, text: str) -> TurnResult:
    """Ajoute le message du visiteur, fait tourner les outils, renvoie la réponse et les cartes."""
    if not is_configured() or budget.over_budget():
        raise Unavailable
    system = [{"type": "text", "text": system_prompt(_knowledge())}]
    history = list(conversation.api_messages)
    start = len(history)
    history.append({"role": "user", "content": text})
    cards: list[dict] = []
    texts: list[str] = []

    for _ in range(MAX_TOOL_ROUNDS):
        response = _create(
            max_tokens=16000,
            system=system,
            tools=tools.TOOLS,
            messages=history,
            cache_control={"type": "ephemeral"},
        )
        _record(conversation, response, "reponse")

        if response.stop_reason == "refusal":
            # Le tour refusé n'entre pas dans l'historique : la conversation peut continuer.
            del history[start:]
            conversation.api_messages = history
            return TurnResult(
                "Je ne peux pas répondre à cette demande. Je peux vous mettre en relation avec l'équipe.",
                [tools.team_card()],
            )

        content = [_dump(b) for b in response.content]
        history.append({"role": "assistant", "content": content})
        # Le texte écrit avant un appel d'outil fait partie de la réponse au visiteur.
        texts += [
            b.text.strip() for b in response.content if getattr(b, "type", "") == "text" and b.text.strip()
        ]
        uses = [b for b in response.content if getattr(b, "type", "") == "tool_use"]
        if response.stop_reason != "tool_use" or not uses:
            conversation.api_messages = history
            reply = "\n\n".join(texts)
            return TurnResult(reply or "Pouvez-vous préciser votre question ?", cards)

        results = []
        for use in uses:
            outcome = tools.run(conversation, use.name, dict(use.input or {}))
            cards.extend(outcome.cards)
            results.append(
                {
                    "type": "tool_result",
                    "tool_use_id": use.id,
                    "content": outcome.result,
                    **({"is_error": True} if outcome.is_error else {}),
                }
            )
        history.append({"role": "user", "content": results})

    # Trop d'allers-retours d'outils : le tour est abandonné, l'historique revient à l'état d'avant.
    del history[start:]
    conversation.api_messages = history
    return TurnResult(
        "Je n'arrive pas à répondre clairement. Voulez-vous parler à l'équipe ?", [tools.team_card()]
    )


def summarize(conversation: Conversation, transcript: str) -> str:
    """Résumé de quelques lignes pour l'équipe. Lève Unavailable si le modèle ne peut pas répondre."""
    if not is_configured() or budget.over_budget():
        raise Unavailable
    response = _create(
        max_tokens=2000,
        messages=[{"role": "user", "content": RESUME.format(transcript=transcript)}],
    )
    _record(conversation, response, "resume")
    if response.stop_reason == "refusal":
        raise Unavailable
    return "\n".join(b.text for b in response.content if getattr(b, "type", "") == "text").strip()
