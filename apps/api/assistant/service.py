"""Ouverture d'une conversation et réponse à un message, en mode IA ou guidé."""

from __future__ import annotations

from dataclasses import dataclass

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from analytics.models import Event

from . import budget, guide, llm
from .models import Conversation, Message
from .prompts import DISCLOSURE

MAX_VISITOR_MESSAGES = 30
MAX_LENGTH = 500


class Refused(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


@dataclass
class Out:
    role: str
    text: str
    cards: list[dict]


def _hello(now=None) -> str:
    from zoneinfo import ZoneInfo

    from booking.models import BookingPolicy

    hour = (now or timezone.now()).astimezone(ZoneInfo(BookingPolicy.current().timezone)).hour
    return "Bonsoir." if hour >= 18 or hour < 5 else "Bonjour."


def _say(conversation: Conversation, text: str, cards: list[dict]) -> Message:
    return Message.objects.create(
        conversation=conversation, role=Message.Role.ASSISTANT, text=text, cards=cards
    )


def _alert_budget_once() -> None:
    """Une alerte par mois à l'équipe quand le plafond est atteint."""
    key = f"assistant:plafond:{timezone.now():%Y-%m}"
    if cache.add(key, 1, timeout=40 * 24 * 3600):
        from .tasks import budget_alert

        transaction.on_commit(budget_alert.delay)


def _switch_to_guide(conversation: Conversation) -> list[Message]:
    conversation.mode = Conversation.Mode.GUIDE
    if budget.over_budget():
        _alert_budget_once()
    text, cards = guide.sector_question()
    return [
        _say(
            conversation,
            "Je passe en mode simplifié : choisissez une réponse ci-dessous, ou demandez l'équipe. " + text,
            cards,
        )
    ]


def open_conversation(path: str) -> tuple[Conversation, list[Message]]:
    available = llm.is_configured() and not budget.over_budget()
    if llm.is_configured() and not available:
        _alert_budget_once()
    with transaction.atomic():
        conversation = Conversation.objects.create(
            mode=Conversation.Mode.IA if available else Conversation.Mode.GUIDE, path=path[:200]
        )
        Event.objects.create(name=Event.Name.ASSISTANT, path=path[:200])
        text, cards = guide.sector_question()
        if available:
            # En mode IA, les choix sont des raccourcis : le libellé part comme message du visiteur.
            for card in cards:
                for item in card["items"]:
                    item["value"] = item["label"]
        messages = [
            _say(conversation, DISCLOSURE, []),
            _say(conversation, f"{_hello()} {text}", cards),
        ]
    return conversation, messages


def post(conversation: Conversation, *, text: str = "", choice: str = "") -> list[Message]:
    """Message libre (mode IA) ou choix (mode guidé). Renvoie les nouveaux messages de l'assistant."""
    text = (text or "").strip()
    choice = (choice or "").strip()[:60]
    if conversation.visitor_messages >= MAX_VISITOR_MESSAGES:
        raise Refused("Cette conversation a atteint sa limite. Réservez un échange ou écrivez à l'équipe.")
    if len(text) > MAX_LENGTH:
        raise Refused(f"Votre message dépasse {MAX_LENGTH} caractères.")
    if not text and not choice:
        raise Refused("Message vide.")

    with transaction.atomic():
        conversation = Conversation.objects.select_for_update().get(pk=conversation.pk)
        label = text or choice
        if choice and not text:
            # Libellé lisible du choix, pour le fil de l'équipe.
            last = conversation.messages.filter(role=Message.Role.ASSISTANT).last()
            for card in last.cards if last else []:
                for item in card.get("items", []) if card.get("type") == "choix" else []:
                    if item.get("value") == choice:
                        label = item["label"]
        Message.objects.create(conversation=conversation, role=Message.Role.VISITEUR, text=label[:MAX_LENGTH])
        conversation.visitor_messages += 1

        if conversation.mode == Conversation.Mode.IA and text:
            try:
                result = llm.turn(conversation, text)
                out = [_say(conversation, result.text, result.cards)]
            except llm.Unavailable:
                out = _switch_to_guide(conversation)
        elif conversation.mode == Conversation.Mode.IA:
            out = [_say(conversation, "Écrivez votre message ci-dessous.", [])]
        else:
            if choice == "equipe" and not conversation.handoff:
                conversation.handoff = True
                from .tasks import summarize

                pk = conversation.pk
                transaction.on_commit(lambda: summarize.delay(pk, "equipe"))
            out = [_say(conversation, t, c) for t, c in guide.answer(conversation, choice)]
        conversation.save()
    return out
