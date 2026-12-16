from django import forms
from django.conf import settings
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404, redirect
from django.template.response import TemplateResponse
from django.utils.html import format_html
from unfold.admin import ModelAdmin
from unfold.decorators import action, display
from unfold.widgets import (
    UnfoldAdminIntegerFieldWidget,
    UnfoldAdminTextareaWidget,
    UnfoldAdminTextInputWidget,
)

from .models import SeasonalEffect


def _slider(low, high, step, **attrs):
    return forms.NumberInput(
        attrs={"type": "range", "min": low, "max": high, "step": step, "class": "cs-range", **attrs}
    )


class SeasonalEffectForm(forms.ModelForm):
    class Meta:
        model = SeasonalEffect
        fields = "__all__"  # noqa: DJ007
        widgets = {
            "density_pct": _slider(25, 200, 5),
            "speed_pct": _slider(20, 300, 5),
            "opacity_pct": _slider(5, 100, 5),
            "wind_pct": _slider(0, 100, 5),
            "size_min": _slider(0.5, 24, 0.5),
            "size_max": _slider(0.5, 24, 0.5),
            "max_particles": UnfoldAdminIntegerFieldWidget(attrs={"min": 20, "max": 600, "step": 10}),
            "color_night": UnfoldAdminTextInputWidget(
                attrs={"placeholder": "#FFFFFF", "maxlength": 7, "autocomplete": "off"}
            ),
            "color_day": UnfoldAdminTextInputWidget(
                attrs={"placeholder": "#8A7366", "maxlength": 7, "autocomplete": "off"}
            ),
            "pages": UnfoldAdminTextareaWidget(attrs={"rows": 4, "placeholder": "/solutions\n/reserver"}),
        }


@admin.register(SeasonalEffect)
class SeasonalEffectAdmin(ModelAdmin):
    """Effets saisonniers : un enregistrement par type (neige, plus tard confettis, feuilles, pétales)."""

    form = SeasonalEffectForm
    list_display = ["label_link", "state", "intensity", "period", "updated_at"]
    list_display_links = ["label_link"]
    actions_detail = ["reset_one"]
    change_form_before_template = "effets/apercu.html"
    fieldsets = [
        ("Activation", {"fields": ["enabled"]}),
        ("Quantité", {"fields": ["intensity", "density_pct", "max_particles"]}),
        ("Apparence", {"fields": ["size_min", "size_max", "opacity_pct", "color_night", "color_day"]}),
        ("Mouvement", {"fields": ["speed_pct", "wind_pct"]}),
        ("Appareils", {"fields": ["on_mobile", "on_tablet", "on_desktop"]}),
        ("Pages concernées", {"fields": ["all_pages", "pages"]}),
        ("Programmation", {"fields": ["start_at", "end_at"]}),
    ]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @display(description="effet", ordering="kind")
    def label_link(self, obj):
        return obj.label

    @display(
        description="état",
        label={"off": "danger", "actif": "success", "programme": "warning", "termine": "info"},
    )
    def state(self, obj):
        text = {"off": "Désactivé", "actif": "Actif", "programme": "Programmé", "termine": "Terminé"}
        state = obj.schedule_state()
        return state, text[state]

    @display(description="période")
    def period(self, obj):
        if not (obj.start_at or obj.end_at):
            return "Sans limite"
        fmt = "%d/%m/%Y %H:%M"
        start = obj.start_at.strftime(fmt) if obj.start_at else "…"
        end = obj.end_at.strftime(fmt) if obj.end_at else "…"
        return format_html("{} → {} (UTC)", start, end)

    def change_view(self, request, object_id, form_url="", extra_context=None):
        extra_context = {**(extra_context or {}), "apercu_origin": settings.SITE_URL}
        return super().change_view(request, object_id, form_url, extra_context)

    @action(description="Rétablir les valeurs par défaut", url_path="reinitialiser", permissions=["change"])
    def reset_one(self, request, object_id):
        effet = get_object_or_404(SeasonalEffect, pk=object_id)
        if not self.has_change_permission(request, effet):
            raise PermissionDenied
        if request.method != "POST":
            context = {
                **self.admin_site.each_context(request),
                "title": f"Rétablir les valeurs par défaut : {effet.label}",
                "opts": self.model._meta,
                "effet": effet,
            }
            return TemplateResponse(request, "effets/reinitialiser.html", context)
        effet.reset_to_defaults()
        self.log_change(request, effet, "Réglages rétablis aux valeurs par défaut.")
        messages.success(request, "Valeurs par défaut rétablies. L'effet est désactivé.")
        return redirect("admin:effets_seasonaleffect_change", object_id)
