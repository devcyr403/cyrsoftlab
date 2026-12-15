from django.contrib import admin
from django.utils.html import format_html, format_html_join
from unfold.admin import ModelAdmin
from unfold.decorators import display

from .models import Conversation, Knowledge, Usage


@admin.register(Knowledge)
class KnowledgeAdmin(ModelAdmin):
    list_display = ["title", "active", "order", "updated_at"]
    list_editable = ["active", "order"]
    search_fields = ["title", "body"]


@admin.register(Conversation)
class ConversationAdmin(ModelAdmin):
    list_display = [
        "created_at",
        "mode_label",
        "page",
        "prospect",
        "visitor_messages",
        "handoff",
        "resume",
        "cost",
    ]
    list_filter = ["mode", "handoff", ("lead", admin.EmptyFieldListFilter)]
    search_fields = ["summary", "messages__text", "lead__user__email"]
    readonly_fields = [
        "created_at",
        "updated_at",
        "mode",
        "path",
        "lead",
        "sector",
        "visitor_messages",
        "handoff",
        "summary",
        "summary_sent_at",
        "fil",
        "cost",
        "input_tokens",
        "output_tokens",
        "cache_read_tokens",
        "cache_write_tokens",
    ]
    fieldsets = [
        (None, {"fields": ["created_at", "updated_at", "mode", "path", "lead", "handoff", "summary", "fil"]}),
        (
            "Coût",
            {
                "classes": ["collapse"],
                "fields": [
                    "cost",
                    "input_tokens",
                    "output_tokens",
                    "cache_read_tokens",
                    "cache_write_tokens",
                ],
            },
        ),
    ]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("lead__user")

    @display(description="mode", label={"ia": "success", "guide": "info"})
    def mode_label(self, obj):
        return obj.mode, obj.get_mode_display()

    @display(description="page")
    def page(self, obj):
        return obj.path or "–"

    @display(description="prospect")
    def prospect(self, obj):
        return obj.lead.user.email if obj.lead else "–"

    @display(description="résumé", boolean=True)
    def resume(self, obj):
        return bool(obj.summary)

    @display(description="fil de la conversation")
    def fil(self, obj):
        rows = format_html_join(
            "",
            '<div style="margin:0 0 12px;"><strong>{}</strong> · <span>{}</span>'
            '<div style="white-space:pre-line;">{}</div>{}</div>',
            (
                (
                    m.get_role_display(),
                    f"{m.created_at:%d/%m %H:%M} UTC",
                    m.text,
                    format_html_join(
                        "",
                        '<div style="opacity:.8;">[{}]</div>',
                        (
                            (c.get("title") or ", ".join(i["label"] for i in c.get("items", [])),)
                            for c in m.cards
                        ),
                    ),
                )
                for m in obj.messages.all()
            ),
        )
        return rows or format_html("{}", "–")


@admin.register(Usage)
class UsageAdmin(ModelAdmin):
    list_display = [
        "created_at",
        "model",
        "purpose",
        "input_tokens",
        "output_tokens",
        "cache_read_tokens",
        "cost",
    ]
    list_filter = ["model", "purpose"]
    date_hierarchy = "created_at"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
