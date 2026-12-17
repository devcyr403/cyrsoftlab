"""Menu latéral de l'admin, vue d'ensemble et feuilles de style : branchés dans config/unfold.py."""

from django.templatetags.static import static
from django.urls import reverse_lazy

# Ce module est importé par les réglages : aucun modèle à l'import, seulement dans les fonctions.


def dashboard_callback(request, context):
    from . import dashboard

    context["dash"] = dashboard.overview()
    return context


def styles():
    return [lambda request: reverse_lazy("forge_css"), lambda request: static("tableau/tableau.css")]


def _perm(codename: str):
    def check(request) -> bool:
        return request.user.has_perm(codename)

    return check


def is_admin(request) -> bool:
    """Réglages : réservés à l'administrateur (superutilisateur ou groupe Administrateur)."""
    from accounts.roles import ADMINISTRATEUR

    user = request.user
    return user.is_superuser or user.groups.filter(name=ADMINISTRATEUR).exists()


def _exact(url: str):
    """Actif seulement sur cette adresse (la liste ne s'allume pas sur la semaine, et inversement)."""

    def active(request) -> bool:
        return request.path == str(reverse_lazy(url))

    return active


def _item(
    title: str, icon: str, url: str, perm: str | None = None, *, admin_only: bool = False, exact: bool = False
) -> dict:
    item = {"title": title, "icon": icon, "link": reverse_lazy(url)}
    if exact:
        item["active"] = _exact(url)
    if admin_only:
        item["permission"] = is_admin
    elif perm:
        item["permission"] = _perm(perm)
    return item


def sidebar() -> dict:
    return {
        "show_search": False,
        "show_all_applications": False,
        "navigation": [
            {
                "title": "Tableau de bord",
                "items": [
                    _item("Vue d'ensemble", "dashboard", "admin:index"),
                    _item(
                        "Rendez-vous",
                        "calendar_view_week",
                        "admin:booking_appointment_semaine",
                        "booking.view_appointment",
                    ),
                    _item(
                        "Liste des rendez-vous",
                        "event_list",
                        "admin:booking_appointment_changelist",
                        "booking.view_appointment",
                        exact=True,
                    ),
                    _item("Prospects", "group", "admin:leads_lead_changelist", "leads.view_lead"),
                    _item(
                        "Conversations",
                        "forum",
                        "admin:assistant_conversation_changelist",
                        "assistant.view_conversation",
                    ),
                    _item(
                        "Horaires",
                        "schedule",
                        "admin:booking_availabilityrule_changelist",
                        "booking.view_availabilityrule",
                    ),
                    _item(
                        "Congés et créneaux bloqués",
                        "event_busy",
                        "admin:booking_availabilityexception_changelist",
                        "booking.view_availabilityexception",
                    ),
                    _item(
                        "Statistiques",
                        "monitoring",
                        "admin:analytics_event_changelist",
                        "analytics.view_event",
                    ),
                ],
            },
            {
                "title": "Réglages",
                "collapsible": True,
                "items": [
                    _item(
                        "Formats de rendez-vous",
                        "tune",
                        "admin:booking_meetingformat_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Règles de réservation",
                        "rule",
                        "admin:booking_bookingpolicy_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Google Agenda",
                        "calendar_month",
                        "admin:agenda_googleaccount_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Connaissances de l'assistant",
                        "menu_book",
                        "admin:assistant_knowledge_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Dépense de l'assistant",
                        "payments",
                        "admin:assistant_usage_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Effets saisonniers",
                        "ac_unit",
                        "admin:effets_seasonaleffect_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Journal des envois",
                        "mail",
                        "admin:notifications_notificationlog_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Demandes de suppression",
                        "person_remove",
                        "admin:accounts_deletionrequest_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Journal des actions", "history", "admin:admin_logentry_changelist", admin_only=True
                    ),
                    _item("Équipe et comptes", "badge", "admin:accounts_user_changelist", admin_only=True),
                    _item(
                        "Groupes et rôles", "shield_person", "admin:auth_group_changelist", admin_only=True
                    ),
                ],
            },
            {
                # Lot 7 : informations et textes du site public, modifiables sans développeur.
                "title": "Site",
                "collapsible": True,
                "items": [
                    _item("À compléter", "checklist", "admin:contenus_a_completer", admin_only=True),
                    _item(
                        "Identité et images",
                        "storefront",
                        "admin:contenus_identite_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Coordonnées et réseaux",
                        "contact_phone",
                        "admin:contenus_coordonnees_changelist",
                        admin_only=True,
                    ),
                    _item("Textes du site", "edit_note", "admin:contenus_texte_changelist", admin_only=True),
                    _item(
                        "Informations légales",
                        "gavel",
                        "admin:contenus_informationslegales_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Référencement",
                        "travel_explore",
                        "admin:contenus_referencement_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Suivi marketing",
                        "ads_click",
                        "admin:contenus_suivimarketing_changelist",
                        admin_only=True,
                    ),
                    _item(
                        "Notifications et assistant",
                        "notifications",
                        "admin:contenus_notifications_changelist",
                        admin_only=True,
                    ),
                ],
            },
        ],
    }
