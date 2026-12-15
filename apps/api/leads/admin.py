import re

from django.contrib import admin, messages
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.urls import path, reverse
from django.utils.html import format_html
from unfold.admin import ModelAdmin, StackedInline, TabularInline
from unfold.decorators import action, display

from tableau.dashboard import SECTEURS, next_step

from .models import Activity, Lead, Note, Plan

CANAUX = {
    "email": (Activity.Kind.EMAIL, "E-mail ouvert"),
    "whatsapp": (Activity.Kind.WHATSAPP, "Conversation WhatsApp ouverte"),
    "appel": (Activity.Kind.APPEL, "Appel lancé"),
}


def contact_url(lead: Lead, canal: str) -> str | None:
    """Lien qui ouvre la messagerie, WhatsApp ou le téléphone de l'équipe."""
    user = lead.user
    digits = re.sub(r"\D", "", user.phone or "")
    if canal == "email":
        return f"mailto:{user.email}?subject=CyrSoftLab%20%3A%20votre%20projet"
    if canal == "whatsapp" and digits:
        return f"https://wa.me/{digits}"
    if canal == "appel" and digits:
        return f"tel:+{digits}"
    return None


class NoteInline(StackedInline):
    model = Note
    extra = 1
    fields = ["text"]
    verbose_name = "note"
    verbose_name_plural = "notes internes"

    def has_change_permission(self, request, obj=None):
        return False


class ActivityInline(TabularInline):
    model = Activity
    extra = 0
    fields = ["created_at", "kind", "summary", "author"]
    readonly_fields = fields
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Lead)
class LeadAdmin(ModelAdmin):
    list_display = ["contact", "secteur", "besoin", "source", "statut", "prochaine_action", "created_at"]
    list_filter = ["status", "source"]
    search_fields = ["user__email", "user__first_name", "user__last_name", "user__company", "need"]
    autocomplete_fields = ["user"]
    raw_id_fields = ["plan"]
    readonly_fields = ["contact_links", "plan_summary", "created_at"]
    fieldsets = [
        (None, {"fields": ["user", "contact_links", "status", "next_action", "next_action_at"]}),
        ("Projet", {"fields": ["need", "source", "plan", "plan_summary", "created_at"]}),
    ]
    inlines = [NoteInline, ActivityInline]
    actions_detail = ["contact_email", "contact_whatsapp", "contact_appel"]

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("user", "plan")

    @display(description="contact", ordering="user__first_name")
    def contact(self, obj):
        name = obj.user.get_full_name() or obj.user.email
        return f"{name} · {obj.user.company}" if obj.user.company else name

    @display(description="secteur")
    def secteur(self, obj):
        return SECTEURS.get(obj.sector, "–")

    @display(description="besoin")
    def besoin(self, obj):
        return (obj.need[:80] + "…") if len(obj.need) > 80 else (obj.need or "–")

    @display(
        description="statut",
        ordering="status",
        label={
            Lead.Status.NOUVEAU: "info",
            Lead.Status.A_RAPPELER: "warning",
            Lead.Status.RDV_FIXE: "primary",
            Lead.Status.DEVIS_ENVOYE: "success",
            Lead.Status.CLIENT: "success",
            Lead.Status.PERDU: "danger",
        },
    )
    def statut(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="prochaine action")
    def prochaine_action(self, obj):
        from django.utils import timezone

        return next_step(obj, timezone.now()) or "–"

    @display(description="contacter")
    def contact_links(self, obj):
        if not obj.pk:
            return "–"
        links = []
        for canal, label in (("email", "E-mail"), ("whatsapp", "WhatsApp"), ("appel", "Appeler")):
            if contact_url(obj, canal):
                url = reverse("admin:leads_lead_contact", args=[obj.pk, canal])
                links.append(
                    format_html('<a class="text-primary-600 underline" href="{}">{}</a>', url, label)
                )
        if not obj.user.phone:
            links.append(
                format_html("<span>{}</span>", "(pas de téléphone : WhatsApp et appel indisponibles)")
            )
        return format_html(" · ".join(["{}"] * len(links)), *links)

    @display(description="plan de l'établi")
    def plan_summary(self, obj):
        if not obj.plan:
            return "–"
        return (
            f"{SECTEURS.get(obj.plan.sector, obj.plan.sector)} : {', '.join(obj.plan.tools) or 'aucun outil'}"
        )

    def get_urls(self):
        urls = super().get_urls()
        custom = [
            path(
                "<int:pk>/contacter/<str:canal>/",
                self.admin_site.admin_view(self.contact_view),
                name="leads_lead_contact",
            )
        ]
        return custom + urls

    def contact_view(self, request, pk: int, canal: str):
        """Inscrit le contact dans l'historique puis ouvre l'application correspondante."""
        lead = get_object_or_404(Lead.objects.select_related("user"), pk=pk)
        if not self.has_view_permission(request, lead) or canal not in CANAUX:
            return HttpResponseRedirect(reverse("admin:leads_lead_changelist"))
        url = contact_url(lead, canal)
        if not url:
            messages.error(request, "Aucun numéro de téléphone pour ce prospect.")
            return HttpResponseRedirect(reverse("admin:leads_lead_change", args=[pk]))
        kind, summary = CANAUX[canal]
        Activity.objects.create(lead=lead, kind=kind, summary=summary, author=request.user)
        return HttpResponseRedirect(url)

    @action(description="E-mail", url_path="email")
    def contact_email(self, request, object_id):
        return self.contact_view(request, int(object_id), "email")

    @action(description="WhatsApp", url_path="whatsapp")
    def contact_whatsapp(self, request, object_id):
        return self.contact_view(request, int(object_id), "whatsapp")

    @action(description="Appeler", url_path="appeler")
    def contact_appel(self, request, object_id):
        return self.contact_view(request, int(object_id), "appel")

    def save_model(self, request, obj, form, change):
        if change and "status" in form.changed_data:
            old = Lead.objects.get(pk=obj.pk).get_status_display()
            super().save_model(request, obj, form, change)
            Activity.objects.create(
                lead=obj,
                kind=Activity.Kind.STATUT,
                summary=f"Statut : {old} → {obj.get_status_display()}",
                author=request.user,
            )
            return
        super().save_model(request, obj, form, change)

    def save_formset(self, request, form, formset, change):
        instances = formset.save(commit=False)
        for instance in instances:
            if isinstance(instance, Note) and not instance.author_id:
                instance.author = request.user
            instance.save()
        for obj in formset.deleted_objects:
            obj.delete()
        formset.save_m2m()


@admin.register(Plan)
class PlanAdmin(ModelAdmin):
    list_display = ["sector", "user", "created_at"]
    list_filter = ["sector"]
    search_fields = ["user__email"]
