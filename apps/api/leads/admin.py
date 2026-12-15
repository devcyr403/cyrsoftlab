from django.contrib import admin
from unfold.admin import ModelAdmin

from .models import Lead, Plan


@admin.register(Lead)
class LeadAdmin(ModelAdmin):
    list_display = ["user", "status", "source", "created_at"]
    list_filter = ["status", "source"]
    search_fields = ["user__email", "need"]
    autocomplete_fields = ["user"]
    raw_id_fields = ["plan"]


@admin.register(Plan)
class PlanAdmin(ModelAdmin):
    list_display = ["sector", "user", "created_at"]
    list_filter = ["sector"]
    search_fields = ["user__email"]
