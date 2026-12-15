from django.contrib import admin
from django.shortcuts import redirect
from django.urls import reverse
from unfold.admin import ModelAdmin
from unfold.decorators import action

from . import google
from .models import GoogleAccount


@admin.register(GoogleAccount)
class GoogleAccountAdmin(ModelAdmin):
    list_display = ["__str__", "calendar_id", "connected_at", "connected_by"]
    fields = ["email", "calendar_id", "connected_at", "connected_by"]
    readonly_fields = ["email", "connected_at", "connected_by"]
    actions_list = ["connect"]

    def has_add_permission(self, request):
        return False

    def changelist_view(self, request, extra_context=None):
        extra_context = {**(extra_context or {}), "subtitle": _status()}
        return super().changelist_view(request, extra_context)

    @action(description="Connecter Google Agenda", url_path="connecter", permissions=["connect"])
    def connect(self, request):
        return redirect(reverse("agenda:connecter"))

    def has_connect_permission(self, request):
        return request.user.is_superuser


def _status() -> str:
    if not google.has_client():
        return "Identifiants Google absents : la réservation fonctionne sans agenda ni lien Meet."
    if not GoogleAccount.objects.exists():
        return "Aucun compte connecté."
    return "Agenda connecté."
