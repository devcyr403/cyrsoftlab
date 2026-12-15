from django.contrib import admin
from unfold.admin import ModelAdmin
from unfold.decorators import action

from .models import NotificationLog
from .tasks import send_notification


@admin.register(NotificationLog)
class NotificationLogAdmin(ModelAdmin):
    list_display = ["created_at", "kind", "recipient", "status", "sent_at"]
    list_filter = ["status", "kind", "channel"]
    search_fields = ["recipient", "subject"]
    date_hierarchy = "created_at"
    readonly_fields = [f.name for f in NotificationLog._meta.fields]
    actions = ["resend"]

    def has_add_permission(self, request):
        return False

    @action(description="Renvoyer")
    def resend(self, request, queryset):
        for log in queryset:
            send_notification.delay(log.pk)
        self.message_user(request, f"{queryset.count()} envoi(s) relancé(s).")
