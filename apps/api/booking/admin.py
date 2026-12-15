from django.contrib import admin, messages
from django.db import IntegrityError
from unfold.admin import ModelAdmin
from unfold.decorators import action

from . import services
from .models import (
    Appointment,
    AvailabilityException,
    AvailabilityRule,
    BookingPolicy,
    MeetingFormat,
    SlotHold,
)


@admin.register(BookingPolicy)
class BookingPolicyAdmin(ModelAdmin):
    list_display = ["__str__", "timezone", "min_notice_hours", "horizon_days", "change_limit_hours"]

    def has_add_permission(self, request):
        return not BookingPolicy.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(MeetingFormat)
class MeetingFormatAdmin(ModelAdmin):
    list_display = [
        "name",
        "code",
        "duration_minutes",
        "requires_confirmation",
        "needs_phone",
        "active",
        "order",
    ]
    list_editable = ["active", "order"]
    readonly_fields = ["code"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(AvailabilityRule)
class AvailabilityRuleAdmin(ModelAdmin):
    list_display = ["host", "weekday", "start_time", "end_time"]
    list_filter = ["host", "weekday"]
    filter_horizontal = ["formats"]


@admin.register(AvailabilityException)
class AvailabilityExceptionAdmin(ModelAdmin):
    list_display = ["start", "end", "host", "reason"]
    list_filter = ["host"]
    date_hierarchy = "start"


@admin.register(Appointment)
class AppointmentAdmin(ModelAdmin):
    list_display = ["start", "format", "visitor", "host", "status"]
    list_filter = ["status", "format", "host"]
    search_fields = ["visitor__email", "visitor__company", "project"]
    date_hierarchy = "start"
    ordering = ["-start"]
    readonly_fields = [
        "public_id",
        "visitor",
        "format",
        "start",
        "end",
        "status",
        "project",
        "phone",
        "lead",
        "meet_url",
        "google_event_id",
        "cancel_reason",
        "created_at",
        "updated_at",
    ]
    fields = ["host", *readonly_fields]
    actions = ["confirm_selected", "cancel_selected", "mark_done", "mark_absent"]

    def has_add_permission(self, request):
        # Les rendez-vous se prennent sur le site : créneaux, blocage et e-mails restent cohérents.
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        try:
            super().save_model(request, obj, form, change)
        except IntegrityError:
            messages.error(request, "Cette personne a déjà un rendez-vous sur ce créneau.")

    @action(description="Confirmer (rencontres demandées)")
    def confirm_selected(self, request, queryset):
        done = [services.confirm(a) for a in queryset.filter(status=Appointment.Status.DEMANDE)]
        self.message_user(request, f"{len(done)} rendez-vous confirmé(s).")

    @action(description="Annuler (prévient le visiteur)")
    def cancel_selected(self, request, queryset):
        done = [services.cancel(a, by_team=True) for a in queryset.filter(status__in=Appointment.ACTIVE)]
        self.message_user(request, f"{len(done)} rendez-vous annulé(s).")

    @action(description="Marquer comme honoré")
    def mark_done(self, request, queryset):
        n = queryset.filter(status__in=Appointment.ACTIVE).update(status=Appointment.Status.HONORE)
        self.message_user(request, f"{n} rendez-vous marqué(s) honoré(s).")

    @action(description="Marquer comme absent")
    def mark_absent(self, request, queryset):
        n = queryset.filter(status__in=Appointment.ACTIVE).update(status=Appointment.Status.ABSENT)
        self.message_user(request, f"{n} rendez-vous marqué(s) absent(s).")


@admin.register(SlotHold)
class SlotHoldAdmin(ModelAdmin):
    list_display = ["start", "host", "visitor", "expires_at"]

    def has_add_permission(self, request):
        return False
