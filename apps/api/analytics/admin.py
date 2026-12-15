from django.contrib import admin
from django.template.response import TemplateResponse
from unfold.admin import ModelAdmin

from tableau import dashboard

from .models import Event


@admin.register(Event)
class EventAdmin(ModelAdmin):
    """La liste des événements devient la page Statistiques : on montre des totaux, pas des lignes."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def changelist_view(self, request, extra_context=None):
        if not self.has_view_permission(request):
            return super().changelist_view(request, extra_context)
        try:
            days = int(request.GET.get("periode", 7))
        except ValueError:
            days = 7
        if days not in dashboard.PERIODES:
            days = 7
        context = {
            **self.admin_site.each_context(request),
            "title": "Statistiques",
            "opts": self.model._meta,
            "s": dashboard.stats(days),
        }
        return TemplateResponse(request, "tableau/statistiques.html", context)
