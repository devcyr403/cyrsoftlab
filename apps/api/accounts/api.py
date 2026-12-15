"""
Comptes visiteurs : complète le mode API d'allauth (monté sur /api/comptes/browser/v1/…).

La connexion par code d'allauth n'envoie un code qu'à un compte existant. `preparer` crée donc le compte
s'il manque, puis le site demande le code à allauth. La réponse est la même dans tous les cas : impossible
de savoir si une adresse a déjà un compte.
"""

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from ninja import Router, Schema
from ninja.decorators import decorate_view
from ninja.security import django_auth

router = Router(tags=["Comptes"])
User = get_user_model()


# Préparations par heure et par adresse IP (20 par défaut, réglage ACCOUNT_PREPARATIONS_PER_HOUR).
def _limit() -> int:
    from django.conf import settings

    return settings.ACCOUNT_PREPARATIONS_PER_HOUR


class PrepareIn(Schema):
    email: str


def _client_ip(request: HttpRequest) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR", "")


@router.get("/csrf", response={204: None}, summary="Pose le cookie CSRF")
@decorate_view(ensure_csrf_cookie)
def csrf(request: HttpRequest):
    return 204, None


@router.post("/preparer", response={204: None, 400: dict, 429: dict}, summary="Prépare la connexion par code")
def prepare(request: HttpRequest, data: PrepareIn):
    email = data.email.strip()
    try:
        validate_email(email)
    except ValidationError:
        return 400, {"detail": "Adresse e-mail invalide."}
    key = f"comptes:preparer:{_client_ip(request)}"
    count = cache.get_or_set(key, 0, timeout=3600)
    if count >= _limit():
        return 429, {"detail": "Trop de demandes. Réessayez dans une heure."}
    cache.incr(key)
    email = User.objects.normalize_email(email).lower()
    user = User.objects.filter(email__iexact=email).first() or User.objects.create_user(email=email)
    # Adresse non vérifiée : allauth la marque vérifiée quand le bon code est saisi.
    if not EmailAddress.objects.filter(user=user, email__iexact=email).exists():
        EmailAddress.objects.create(user=user, email=email, primary=True, verified=False)
    return 204, None


class MeOut(Schema):
    email: str
    first_name: str
    company: str
    phone: str


@router.get("/moi", response=MeOut | None, summary="Compte connecté (null sans session)")
def me(request: HttpRequest):
    # Toujours 200 : le site vérifie la session à chaque chargement sans produire d'erreur.
    return request.user if request.user.is_authenticated else None


# ---------- Données du visiteur : export et demande de suppression ----------


@router.get("/mes-donnees", auth=django_auth, summary="Télécharger mes données (JSON)")
def my_data(request: HttpRequest):
    from .privacy import export

    response = JsonResponse(export(request.auth), json_dumps_params={"ensure_ascii": False, "indent": 2})
    response["Content-Disposition"] = 'attachment; filename="cyrsoftlab-mes-donnees.json"'
    response["Cache-Control"] = "no-store"
    return response


class DeletionOut(Schema):
    created_at: str
    nouvelle: bool


@router.post(
    "/suppression",
    auth=django_auth,
    response={202: DeletionOut, 403: dict},
    summary="Demander la suppression de mon compte",
)
def ask_deletion(request: HttpRequest):
    from .privacy import request_deletion

    if request.auth.is_staff:
        return 403, {"detail": "Un compte de l'équipe se supprime depuis le tableau de bord."}
    demande, created = request_deletion(request.auth)
    return 202, {"created_at": demande.created_at.isoformat(), "nouvelle": created}


@router.get("/suppression", auth=django_auth, response=DeletionOut | None, summary="Demande en attente")
def pending_deletion(request: HttpRequest):
    from .models import DeletionRequest

    demande = DeletionRequest.objects.filter(
        user=request.auth, status=DeletionRequest.Status.EN_ATTENTE
    ).first()
    return {"created_at": demande.created_at.isoformat(), "nouvelle": False} if demande else None
