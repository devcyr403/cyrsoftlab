from collections.abc import Callable

from allauth.mfa.utils import is_mfa_enabled
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.shortcuts import redirect
from django.urls import reverse
from django.utils.http import urlencode


class StaffMfaRequiredMiddleware:
    """
    Double authentification obligatoire pour l'équipe : un membre (is_staff) sans authentificateur
    TOTP est renvoyé vers l'écran d'activation d'allauth avant d'accéder au tableau de bord.
    """

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        if self._doit_activer_la_2fa(request):
            return redirect(f"{reverse('mfa_activate_totp')}?{urlencode({'next': request.get_full_path()})}")
        return self.get_response(request)

    @staticmethod
    def _doit_activer_la_2fa(request: HttpRequest) -> bool:
        if not settings.STAFF_MFA_REQUIRED:
            return False
        if not request.path.startswith("/admin/"):
            return False
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated or not user.is_staff:
            return False
        return not is_mfa_enabled(user, types=["totp"])
