"""Rubrique « Site » de l'admin : réglages en fiches uniques, textes du site, page « À compléter »."""

from __future__ import annotations

from django import forms
from django.contrib import admin, messages
from django.db import transaction
from django.db.models import F
from django.shortcuts import redirect
from django.template.response import TemplateResponse
from django.urls import path, reverse
from django.utils.html import format_html
from unfold.admin import ModelAdmin
from unfold.decorators import action, display

from . import a_completer
from .models import (
    Coordonnees,
    Identite,
    InformationsLegales,
    Notifications,
    Referencement,
    SuiviMarketing,
    Texte,
)


class FicheUniqueAdmin(ModelAdmin):
    """Une seule fiche : la liste ouvre directement la fiche, ni ajout ni suppression."""

    def changelist_view(self, request, extra_context=None):
        obj = self.model.charger()
        return redirect(reverse(f"admin:{obj._meta.app_label}_{obj._meta.model_name}_change", args=[obj.pk]))

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def response_change(self, request, obj):
        messages.success(request, "Enregistré. Le site est mis à jour dans quelques secondes.")
        return redirect(request.path)


@admin.register(Identite)
class IdentiteAdmin(FicheUniqueAdmin):
    fieldsets = [
        (None, {"fields": ["nom", "slogan"]}),
        ("Images", {"fields": ["logo", "favicon", "image_partage"]}),
    ]

    def get_urls(self):
        vue = self.admin_site.admin_view(self.a_completer_view)
        return [path("a-completer/", vue, name="contenus_a_completer"), *super().get_urls()]

    def a_completer_view(self, request):
        if not self.has_view_permission(request):
            from django.core.exceptions import PermissionDenied

            raise PermissionDenied
        pts = a_completer.points()
        categories: dict[str, list] = {}
        for p in pts:
            categories.setdefault(p.categorie, []).append(p)
        context = {
            **self.admin_site.each_context(request),
            "title": "À compléter avant le lancement",
            "categories": categories,
            "manquants_obligatoires": sum(
                1 for p in pts if not p.fait and p.niveau == a_completer.OBLIGATOIRE
            ),
            "manquants_recommandes": sum(1 for p in pts if not p.fait and p.niveau == a_completer.RECOMMANDE),
        }
        return TemplateResponse(request, "contenus/a_completer.html", context)


@admin.register(Coordonnees)
class CoordonneesAdmin(FicheUniqueAdmin):
    fieldsets = [
        ("Contact", {"fields": ["email", "telephone", "whatsapp", "ville", "adresse", "horaires"]}),
        (
            "Réseaux sociaux",
            {"fields": Coordonnees.RESEAUX, "description": "Seuls les liens renseignés sont affichés."},
        ),
    ]


@admin.register(InformationsLegales)
class InformationsLegalesAdmin(FicheUniqueAdmin):
    fieldsets = [
        (
            None,
            {
                "fields": [
                    "raison_sociale",
                    "forme_juridique",
                    "capital",
                    "siege",
                    "immatriculation",
                    "identifiant_fiscal",
                    "directeur_publication",
                    "hebergeur",
                ],
                "description": "Affichées sur la page Mentions légales. Les textes des pages légales se "
                "modifient dans Textes du site (rubriques Mentions légales, Politique de confidentialité, "
                "Conditions générales).",
            },
        ),
    ]


@admin.register(Referencement)
class ReferencementAdmin(FicheUniqueAdmin):
    fieldsets = [
        (
            None,
            {
                "fields": ["indexation", "google_verification", "bing_verification"],
                "description": "Titres et descriptions des pages : Textes du site, rubrique Référencement.",
            },
        ),
    ]


@admin.register(Notifications)
class NotificationsAdmin(FicheUniqueAdmin):
    fields = ["email_alertes", "budget_assistant"]


@admin.register(SuiviMarketing)
class SuiviMarketingAdmin(FicheUniqueAdmin):
    """Une section par intégration : interrupteur, puis seulement les champs nécessaires."""

    fieldsets = [
        (
            "Meta Pixel (Facebook et Instagram)",
            {"fields": ["meta_actif", "meta_pixel_id"]},
        ),
        (
            "Google Analytics 4",
            {"fields": ["ga4_actif", "ga4_mesure_id"]},
        ),
        (
            "Google Ads",
            {"fields": ["ads_actif", "ads_conversion_id", "ads_libelle"]},
        ),
        (
            "TikTok Pixel",
            {
                "fields": ["tiktok_actif", "tiktok_pixel_id"],
                "description": "Les balises ne se chargent qu'avec l'accord du visiteur (bandeau du site). "
                "Elles n'apparaissent pas tant que l'intégration est inactive ou incomplète.",
            },
        ),
    ]


class ModifieFilter(admin.SimpleListFilter):
    title = "état"
    parameter_name = "etat"

    def lookups(self, request, model_admin):
        return [("modifie", "Modifié"), ("origine", "Texte d'origine")]

    def queryset(self, request, queryset):
        if self.value() == "modifie":
            return queryset.exclude(valeur=F("defaut")).exclude(valeur="")
        if self.value() == "origine":
            return queryset.filter(valeur=F("defaut"))
        return queryset


class TexteForm(forms.ModelForm):
    retablir = forms.BooleanField(
        label="Rétablir le texte d'origine",
        required=False,
        help_text="Cocher puis enregistrer pour annuler les modifications.",
    )

    class Meta:
        model = Texte
        fields = ["valeur"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        t = self.instance
        champ = self.fields["valeur"]
        champ.required = False
        attrs = {"maxlength": t.longueur_max}
        if t.markdown:
            champ.widget = forms.Textarea(attrs={**attrs, "rows": 24})
            champ.help_text = (
                f"Markdown : ## Titre, - liste, **gras**, [lien](https://…). {{nom}}, {{email}} et "
                f"{{raison_sociale}} sont remplacés par les réglages. {t.longueur_max} caractères au plus."
            )
        elif t.multiligne:
            champ.widget = forms.Textarea(attrs={**attrs, "rows": 4})
            champ.help_text = f"{t.longueur_max} caractères au plus, pour garder la mise en page."
        else:
            champ.widget = forms.TextInput(attrs={**attrs, "size": 80})
            champ.help_text = f"{t.longueur_max} caractères au plus, pour garder la mise en page."

    def clean(self):
        data = super().clean()
        if data.get("retablir"):
            data["valeur"] = self.instance.defaut
            self.instance.valeur = self.instance.defaut
            self.errors.pop("valeur", None)
        return data


@admin.register(Texte)
class TexteAdmin(ModelAdmin):
    form = TexteForm
    list_display = ["libelle", "rubrique", "apercu", "etat"]
    list_filter = ["rubrique", ModifieFilter]
    search_fields = ["libelle", "valeur", "defaut"]
    readonly_fields = ["rubrique", "libelle", "origine"]
    fields = ["rubrique", "libelle", "origine", "valeur", "retablir"]
    list_per_page = 50
    actions = ["retablir_selection"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @display(description="texte affiché")
    def apercu(self, obj):
        texte = obj.valeur or obj.defaut
        return texte if len(texte) <= 90 else f"{texte[:88]}…"

    @display(description="état", label={"modifié": "warning", "origine": "info"})
    def etat(self, obj):
        return ("modifié", "Modifié") if obj.modifie else ("origine", "Texte d'origine")

    @display(description="texte d'origine")
    def origine(self, obj):
        return format_html('<span style="white-space: pre-wrap">{}</span>', obj.defaut or "(vide)")

    @action(description="Rétablir le texte d'origine")
    def retablir_selection(self, request, queryset):
        from .tasks import rafraichir_site

        n = queryset.exclude(valeur=F("defaut")).update(valeur=F("defaut"))
        if n:
            for t in queryset:
                self.log_change(request, t, "Texte d'origine rétabli.")
            transaction.on_commit(rafraichir_site.delay)
        messages.success(request, f"{n} texte(s) rétabli(s).")

    def response_change(self, request, obj):
        messages.success(request, "Texte enregistré. Le site est mis à jour dans quelques secondes.")
        return super().response_change(request, obj)
