from django.contrib import admin, messages
from django.contrib.admin.models import LogEntry
from django.contrib.auth.admin import GroupAdmin as BaseGroupAdmin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import Group
from django.core.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404, redirect
from django.template.response import TemplateResponse
from django.utils import timezone
from unfold.admin import ModelAdmin
from unfold.decorators import action, display
from unfold.forms import AdminPasswordChangeForm

from .forms import UserChangeForm, UserCreationForm
from .models import DeletionRequest, User

admin.site.unregister(Group)


@admin.register(User)
class UserAdmin(BaseUserAdmin, ModelAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm

    ordering = ["-date_joined"]
    list_display = ["email", "first_name", "last_name", "company", "is_staff", "is_active", "date_joined"]
    list_filter = ["is_staff", "is_superuser", "is_active"]
    search_fields = ["email", "first_name", "last_name", "company"]
    readonly_fields = ["last_login", "date_joined"]
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Identité", {"fields": ("first_name", "last_name", "phone", "company")}),
        (
            "Droits",
            {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")},
        ),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "usable_password", "password1", "password2")}),
    )


@admin.register(Group)
class GroupAdmin(BaseGroupAdmin, ModelAdmin):
    pass


@admin.register(DeletionRequest)
class DeletionRequestAdmin(ModelAdmin):
    """Demandes de suppression : l'administrateur supprime le compte après vérification."""

    list_display = ["created_at", "email", "status_label", "processed_at", "processed_by"]
    list_filter = ["status"]
    readonly_fields = ["created_at", "email", "user", "status", "processed_at", "processed_by"]
    actions_detail = ["erase_one"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @display(description="statut", label={"en_attente": "warning", "traitee": "success"})
    def status_label(self, obj):
        return obj.status, obj.get_status_display()

    @action(description="Supprimer le compte", url_path="supprimer", permissions=["change"])
    def erase_one(self, request, object_id):
        from booking.models import Appointment

        from .tasks import erase_account

        demande = get_object_or_404(DeletionRequest.objects.select_related("user"), pk=object_id)
        if demande.status != DeletionRequest.Status.EN_ATTENTE or demande.user is None:
            messages.info(request, "Cette demande est déjà traitée.")
            return redirect("admin:accounts_deletionrequest_change", object_id)
        if demande.user.is_staff:
            raise PermissionDenied
        if request.method != "POST":
            actifs = Appointment.objects.filter(
                visitor=demande.user, status__in=Appointment.ACTIVE, start__gt=timezone.now()
            ).count()
            context = {
                **self.admin_site.each_context(request),
                "title": "Supprimer ce compte ?",
                "opts": self.model._meta,
                "demande": demande,
                "actifs": actifs,
            }
            return TemplateResponse(request, "tableau/confirmer_suppression.html", context)
        self.log_change(request, demande, "Suppression du compte lancée.")
        erase_account.delay(demande.pk, request.user.pk)
        messages.success(request, "Suppression lancée ; le visiteur recevra une confirmation par e-mail.")
        return redirect("admin:accounts_deletionrequest_changelist")


@admin.register(LogEntry)
class LogEntryAdmin(ModelAdmin):
    """Journal des actions de l'équipe dans le tableau de bord (ajouts, modifications, suppressions)."""

    list_display = ["action_time", "user", "action_label", "content_type", "object_repr", "message"]
    list_filter = ["action_flag", "content_type"]
    search_fields = ["object_repr", "change_message", "user__email"]
    date_hierarchy = "action_time"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @display(description="action", label={1: "success", 2: "info", 3: "danger"})
    def action_label(self, obj):
        return obj.action_flag, {1: "Ajout", 2: "Modification", 3: "Suppression"}.get(obj.action_flag, "")

    @display(description="détail")
    def message(self, obj):
        return obj.get_change_message()
