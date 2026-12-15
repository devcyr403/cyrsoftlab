"""API de l'assistant pour le site : conversation anonyme identifiée par un jeton aléatoire."""

from django.core.cache import cache
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Field, Router, Schema
from ninja.errors import HttpError

from . import budget, llm, service
from .models import Conversation, Message

router = Router(tags=["Assistant"])


def _per_hour() -> int:
    from django.conf import settings

    return settings.ASSISTANT_CONVERSATIONS_PER_HOUR


class StatusOut(Schema):
    online: bool


class MessageOut(Schema):
    role: str
    text: str
    cards: list[dict]


class ConversationOut(Schema):
    token: str
    mode: str
    online: bool
    messages: list[MessageOut]


class OpenIn(Schema):
    path: str = Field("", max_length=200)


class PostIn(Schema):
    text: str = Field("", max_length=2000)
    choice: str = Field("", max_length=60)


def _ip(request: HttpRequest) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR", "")


def _out(conversation: Conversation, messages: list[Message]) -> dict:
    return {
        "token": conversation.token,
        "mode": conversation.mode,
        "online": conversation.mode == Conversation.Mode.IA,
        "messages": [{"role": m.role, "text": m.text, "cards": m.cards} for m in messages],
    }


@router.get("/statut", response=StatusOut, summary="L'assistant répond-il avec le modèle ?")
def status(request: HttpRequest):
    return {"online": llm.is_configured() and not budget.over_budget()}


@router.post("/conversations", response={201: ConversationOut, 429: dict}, summary="Ouvrir une conversation")
def open_conversation(request: HttpRequest, data: OpenIn):
    key = f"assistant:ouvertures:{_ip(request)}"
    count = cache.get_or_set(key, 0, timeout=3600)
    if count >= _per_hour():
        return 429, {
            "detail": "Trop de conversations ouvertes. Réessayez dans une heure ou réservez un échange."
        }
    cache.incr(key)
    path = data.path.split("?")[0].split("#")[0]
    conversation, messages = service.open_conversation(path)
    return 201, _out(conversation, messages)


@router.get("/conversations/{token}", response=ConversationOut, summary="Reprendre une conversation")
def resume(request: HttpRequest, token: str):
    conversation = get_object_or_404(Conversation, token=token)
    return _out(conversation, list(conversation.messages.all()))


@router.post("/conversations/{token}/messages", response=ConversationOut, summary="Envoyer un message")
def post_message(request: HttpRequest, token: str, data: PostIn):
    conversation = get_object_or_404(Conversation, token=token)
    try:
        messages = service.post(conversation, text=data.text, choice=data.choice)
    except service.Refused as exc:
        raise HttpError(422, exc.message) from exc
    conversation.refresh_from_db()
    return _out(conversation, messages)
