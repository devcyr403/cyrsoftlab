import pytest
from django.contrib.auth.models import Group

from accounts.roles import ADMINISTRATEUR, COMMERCIAL

REGLAGES = [
    "/admin/booking/meetingformat/",
    "/admin/booking/bookingpolicy/",
    "/admin/agenda/googleaccount/",
    "/admin/notifications/notificationlog/",
    "/admin/auth/group/",
]
QUOTIDIEN = [
    "/admin/",
    "/admin/booking/appointment/",
    "/admin/booking/appointment/semaine/",
    "/admin/booking/appointment/nouveau/",
    "/admin/booking/availabilityrule/",
    "/admin/booking/availabilityexception/",
    "/admin/leads/lead/",
    "/admin/analytics/event/",
]


@pytest.mark.django_db
def test_les_deux_groupes_existent_apres_migration():
    assert Group.objects.filter(name=ADMINISTRATEUR).exists()
    commercial = Group.objects.get(name=COMMERCIAL)
    codes = set(commercial.permissions.values_list("codename", flat=True))
    assert {"add_appointment", "change_lead", "add_note", "view_event"} <= codes
    assert not codes & {"view_meetingformat", "view_bookingpolicy", "change_group", "view_googleaccount"}


@pytest.mark.parametrize("url", QUOTIDIEN)
def test_le_commercial_accede_au_quotidien(client_commercial, url):
    assert client_commercial.get(url).status_code == 200


@pytest.mark.parametrize("url", REGLAGES)
def test_le_commercial_ne_voit_pas_les_reglages(client_commercial, url):
    assert client_commercial.get(url).status_code == 403


@pytest.mark.parametrize("url", QUOTIDIEN + REGLAGES)
def test_l_administrateur_accede_a_tout(client_admin, url):
    assert client_admin.get(url).status_code == 200


def test_le_menu_du_commercial_n_a_pas_de_reglages(client_commercial):
    html = client_commercial.get("/admin/").content.decode()
    assert "Prospects" in html
    assert "Formats de rendez-vous" not in html
    assert "Conversations" not in html


def test_le_menu_de_l_administrateur_a_les_reglages(client_admin):
    html = client_admin.get("/admin/").content.decode()
    assert "Formats de rendez-vous" in html
    assert "Groupes et rôles" in html
