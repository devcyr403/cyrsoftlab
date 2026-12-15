from datetime import timedelta

from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.core.exceptions import PermissionDenied
from django.db import IntegrityError
from django.shortcuts import get_object_or_404, redirect
from django.template.response import TemplateResponse
from django.urls import path
from django.utils import timezone
from unfold.admin import ModelAdmin
from unfold.decorators import action

from tableau import dashboard
from tableau.forms import NewAppointmentForm, RescheduleForm, week_param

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
    actions_list = ["open_week", "open_new"]
    actions_detail = ["confirm_one", "reschedule_one", "cancel_one", "done_one", "absent_one"]

    def has_add_permission(self, request):
        # Les rendez-vous se prennent sur le site : créneaux, blocage et e-mails restent cohérents.
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_nouveau_permission(self, request) -> bool:
        # Bouton « Nouveau rendez-vous » : écran de l'équipe, pas l'ajout standard de l'admin.
        return request.user.has_perm("booking.add_appointment")

    def save_model(self, request, obj, form, change):
        try:
            super().save_model(request, obj, form, change)
        except IntegrityError:
            messages.error(request, "Cette personne a déjà un rendez-vous sur ce créneau.")

    # ---------- Écrans de l'équipe : semaine, nouveau rendez-vous, report ----------

    def get_urls(self):
        custom = [
            path("semaine/", self.admin_site.admin_view(self.week_view), name="booking_appointment_semaine"),
            path("nouveau/", self.admin_site.admin_view(self.new_view), name="booking_appointment_nouveau"),
            path(
                "<int:pk>/reporter/",
                self.admin_site.admin_view(self.reschedule_view),
                name="booking_appointment_reporter",
            ),
        ]
        return custom + super().get_urls()

    def _context(self, request, title, **extra):
        return {**self.admin_site.each_context(request), "title": title, "opts": self.model._meta, **extra}

    def week_view(self, request):
        if not self.has_view_permission(request):
            raise PermissionDenied
        now = timezone.now()
        tz = dashboard.team_tz()
        monday = week_param(request.GET.get("semaine"), dashboard.week_start(now, tz))
        host = request.GET.get("membre")
        days = dashboard.week(monday, now, days=7, host_id=int(host) if host and host.isdigit() else None)
        # Le week-end n'apparaît que s'il contient un rendez-vous.
        if not days[5].items and not days[6].items:
            days = days[:5]
        hosts = get_user_model().objects.filter(hosted_appointments__isnull=False).distinct()
        sunday = monday + timedelta(days=6)
        return TemplateResponse(
            request,
            "tableau/semaine.html",
            self._context(
                request,
                f"Semaine du {_day_month(monday)}",
                days=days,
                zone=dashboard.zone_label(tz, now),
                period=f"Du {_day_month(monday)} au {_day_month(sunday)}",
                previous=(monday - timedelta(days=7)).isoformat(),
                next=(monday + timedelta(days=7)).isoformat(),
                hosts=hosts if hosts.count() > 1 else [],
                host=host or "",
            ),
        )

    def new_view(self, request):
        if not request.user.has_perm("booking.add_appointment"):
            raise PermissionDenied
        formats = MeetingFormat.objects.filter(active=True)
        fmt = formats.filter(code=request.GET.get("format", "")).first()
        if fmt is None:
            return TemplateResponse(
                request,
                "tableau/nouveau_rdv.html",
                self._context(request, "Nouveau rendez-vous", formats=formats),
            )
        form = NewAppointmentForm(request.POST or None, fmt=fmt)
        if request.method == "POST" and form.is_valid():
            data = form.cleaned_data
            User = get_user_model()
            email = User.objects.normalize_email(data["email"]).lower()
            visitor = User.objects.filter(email__iexact=email).first() or User.objects.create_user(
                email=email
            )
            # Les champs vides du compte sont complétés ; ceux déjà remplis ne sont pas écrasés.
            changed = []
            for f in ("first_name", "last_name", "company"):
                if data[f].strip() and not getattr(visitor, f):
                    setattr(visitor, f, data[f].strip())
                    changed.append(f)
            if changed:
                visitor.save(update_fields=changed)
            try:
                appointment = services.book(
                    visitor,
                    fmt,
                    data["start"],
                    project=data["project"].strip(),
                    phone=data["phone"].strip(),
                    booked_by=request.user,
                )
            except services.SlotUnavailable:
                form.add_error("start", "Ce créneau vient d'être pris. Choisissez-en un autre.")
            else:
                self.log_addition(request, appointment, "Rendez-vous créé par l'équipe.")
                messages.success(request, "Rendez-vous créé ; la confirmation part par e-mail.")
                return redirect("admin:booking_appointment_change", appointment.pk)
        return TemplateResponse(
            request,
            "tableau/nouveau_rdv.html",
            self._context(request, f"Nouveau rendez-vous · {fmt.name}", form=form, fmt=fmt, formats=formats),
        )

    def reschedule_view(self, request, pk: int):
        appointment = get_object_or_404(Appointment.objects.select_related("format", "visitor"), pk=pk)
        if not self.has_change_permission(request, appointment):
            raise PermissionDenied
        if not appointment.is_active:
            messages.error(request, "Ce rendez-vous n'est plus actif : il ne peut pas être déplacé.")
            return redirect("admin:booking_appointment_change", pk)
        form = RescheduleForm(request.POST or None, appointment=appointment)
        if request.method == "POST" and form.is_valid():
            try:
                services.reschedule(appointment, form.cleaned_data["start"], by_team=True)
            except services.SlotUnavailable:
                form.add_error("start", "Ce créneau vient d'être pris. Choisissez-en un autre.")
            else:
                self.log_change(
                    request, appointment, f"Reporté au {form.cleaned_data['start']:%d/%m/%Y %H:%M} UTC."
                )
                messages.success(request, "Rendez-vous déplacé ; le visiteur est prévenu par e-mail.")
                return redirect("admin:booking_appointment_change", pk)
        local = appointment.start.astimezone(dashboard.team_tz())
        day = f"{dashboard.JOURS[local.weekday()]} {local.day} {dashboard.MOIS[local.month - 1]}"
        return TemplateResponse(
            request,
            "tableau/reporter.html",
            self._context(
                request,
                "Reporter le rendez-vous",
                form=form,
                appointment=appointment,
                current=f"{day} à {local:%H:%M}",
            ),
        )

    @action(description="Semaine", url_path="ouvrir-semaine", icon="calendar_view_week")
    def open_week(self, request):
        return redirect("admin:booking_appointment_semaine")

    @action(
        description="Nouveau rendez-vous",
        url_path="ouvrir-nouveau",
        icon="add",
        permissions=["nouveau"],
    )
    def open_new(self, request):
        return redirect("admin:booking_appointment_nouveau")

    def _one(self, request, object_id, run, done: str, question: str):
        """Action de la fiche : page de confirmation en GET, changement seulement en POST (jeton CSRF)."""
        appointment = get_object_or_404(Appointment.objects.select_related("format", "visitor"), pk=object_id)
        if not self.has_change_permission(request, appointment):
            raise PermissionDenied
        if request.method != "POST":
            return TemplateResponse(
                request,
                "tableau/confirmer.html",
                self._context(request, question, appointment=appointment),
            )
        try:
            run(appointment)
        except services.ChangeNotAllowed:
            messages.error(request, "Action impossible pour ce statut.")
        else:
            self.log_change(request, appointment, done)
            messages.success(request, done)
        return redirect("admin:booking_appointment_change", object_id)

    @action(description="Confirmer", url_path="confirmer")
    def confirm_one(self, request, object_id):
        return self._one(
            request, object_id, services.confirm, "Rendez-vous confirmé.", "Confirmer ce rendez-vous ?"
        )

    @action(description="Reporter", url_path="ouvrir-report")
    def reschedule_one(self, request, object_id):
        return redirect("admin:booking_appointment_reporter", object_id)

    @action(description="Annuler", url_path="annuler")
    def cancel_one(self, request, object_id):
        return self._one(
            request,
            object_id,
            lambda a: services.cancel(a, by_team=True),
            "Rendez-vous annulé ; le visiteur est prévenu.",
            "Annuler ce rendez-vous ?",
        )

    @action(description="Honoré", url_path="honore")
    def done_one(self, request, object_id):
        return self._one(
            request,
            object_id,
            lambda a: _set_final(a, Appointment.Status.HONORE),
            "Marqué honoré.",
            "Marquer ce rendez-vous comme honoré ?",
        )

    @action(description="Absent", url_path="absent")
    def absent_one(self, request, object_id):
        return self._one(
            request,
            object_id,
            lambda a: _set_final(a, Appointment.Status.ABSENT),
            "Marqué absent.",
            "Marquer le visiteur comme absent ?",
        )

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


def _set_final(appointment: Appointment, status: str) -> None:
    """Honoré ou absent : seulement pour un rendez-vous actif déjà commencé."""
    if not appointment.is_active or appointment.start > timezone.now():
        raise services.ChangeNotAllowed
    appointment.status = status
    appointment.save(update_fields=["status", "updated_at"])


def _day_month(d) -> str:
    return f"{d.day} {dashboard.MOIS[d.month - 1]}"
