"""
Connexion du compte Google Agenda de l'équipe (OAuth, accès hors ligne).

Réservé aux administrateurs, depuis l'admin : « Connecter Google Agenda ». Google renvoie vers
/agenda/google/retour, qui enregistre le jeton chiffré. L'adresse de retour doit être déclarée telle quelle
dans la console Google Cloud.
"""

import logging

from django.conf import settings
from django.contrib import messages
from django.contrib.admin.views.decorators import staff_member_required
from django.http import HttpRequest, HttpResponse
from django.shortcuts import redirect
from django.urls import reverse

from . import google
from .models import GoogleAccount

logger = logging.getLogger(__name__)
SESSION_KEY = "agenda_oauth"
ADMIN_URL = "admin:agenda_googleaccount_changelist"


def _flow(request: HttpRequest, state: str | None = None):
    from google_auth_oauthlib.flow import Flow

    flow = Flow.from_client_config(google.client_config(), scopes=google.SCOPES, state=state)
    flow.redirect_uri = request.build_absolute_uri(reverse("agenda:retour"))
    return flow


@staff_member_required
def connect(request: HttpRequest) -> HttpResponse:
    if not request.user.is_superuser:
        messages.error(request, "Seul un administrateur peut connecter l’agenda.")
        return redirect(ADMIN_URL)
    if not google.has_client():
        messages.error(request, "Identifiants Google ou clé de chiffrement absents (variables GOOGLE_*).")
        return redirect(ADMIN_URL)
    flow = _flow(request)
    url, state = flow.authorization_url(
        access_type="offline", prompt="consent", include_granted_scopes="true"
    )
    request.session[SESSION_KEY] = {"state": state, "verifier": flow.code_verifier}
    return redirect(url)


@staff_member_required
def callback(request: HttpRequest) -> HttpResponse:
    saved = request.session.pop(SESSION_KEY, None)
    if not request.user.is_superuser or not saved or request.GET.get("state") != saved["state"]:
        messages.error(request, "Connexion refusée : demande expirée ou invalide. Recommencez.")
        return redirect(ADMIN_URL)
    if "error" in request.GET:
        messages.error(request, "Google a refusé l’accès à l’agenda.")
        return redirect(ADMIN_URL)
    flow = _flow(request, state=saved["state"])
    flow.code_verifier = saved["verifier"]
    try:
        flow.fetch_token(code=request.GET.get("code", ""))
    except Exception:
        logger.exception("Échange du code Google impossible")
        messages.error(request, "Échange du code avec Google impossible. Recommencez.")
        return redirect(ADMIN_URL)
    refresh = flow.credentials.refresh_token
    if not refresh:
        messages.error(request, "Google n’a pas fourni d’accès hors ligne. Retirez l’accès puis recommencez.")
        return redirect(ADMIN_URL)
    GoogleAccount.objects.all().delete()
    account = GoogleAccount(calendar_id=settings.GOOGLE_CALENDAR_ID, connected_by=request.user)
    account.refresh_token = refresh
    account.save()
    try:
        account.email = google.account_email()
        account.save(update_fields=["email"])
    except Exception:
        logger.exception("Lecture de l'adresse du compte Google impossible")
    messages.success(request, f"Google Agenda connecté ({account}).")
    return redirect(ADMIN_URL)
