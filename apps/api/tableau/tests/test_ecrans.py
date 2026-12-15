from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from django.utils import timezone

from analytics.models import Event
from booking import services
from booking.models import Appointment, MeetingFormat
from leads.models import Activity, Lead
from tableau.forms import slot_choices

User = get_user_model()


def premier_creneau(fmt, **kwargs):
    return slot_choices(fmt, **kwargs)[0][0]


def test_forge_css_donne_les_deux_modes(client):
    response = client.get("/admin/forge.css")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/css")
    css = response.content.decode()
    assert ":root{" in css and "html.dark{" in css and "--ember:" in css


def test_vue_d_ensemble(client_admin):
    response = client_admin.get("/admin/")
    html = response.content.decode()
    assert "Visites · 7 j" in html
    assert "Parcours de conversion" in html
    assert "[Données de démo]" not in html


def test_nouveau_rendez_vous_par_l_equipe(client_commercial, commercial, django_capture_on_commit_callbacks):
    visio = MeetingFormat.objects.get(code="visio")
    assert "Visioconférence" in client_commercial.get("/admin/booking/appointment/nouveau/").content.decode()
    start = premier_creneau(visio)
    with django_capture_on_commit_callbacks(execute=True):
        response = client_commercial.post(
            "/admin/booking/appointment/nouveau/?format=visio",
            {"email": "Prospect@Exemple.tg", "first_name": "Kofi", "company": "Atelier", "start": start},
        )
    appointment = Appointment.objects.get()
    assert response.status_code == 302
    assert response["Location"] == f"/admin/booking/appointment/{appointment.pk}/change/"
    visiteur = appointment.visitor
    assert visiteur.email == "prospect@exemple.tg"
    assert (visiteur.first_name, visiteur.company) == ("Kofi", "Atelier")
    assert appointment.host == commercial
    lead = Lead.objects.get(user=visiteur)
    assert lead.status == Lead.Status.RDV_FIXE
    activity = Activity.objects.get(lead=lead)
    assert activity.author == commercial
    assert Event.objects.filter(name=Event.Name.RESERVATION, detail="visio").exists()
    # Même e-mail de confirmation que sur le site.
    assert any("prospect@exemple.tg" in m.to for m in mail.outbox)


def test_nouveau_rendez_vous_exige_le_telephone_pour_un_appel(client_commercial):
    tel = MeetingFormat.objects.get(code="telephone")
    response = client_commercial.post(
        "/admin/booking/appointment/nouveau/?format=telephone",
        {"email": "prospect@exemple.tg", "start": premier_creneau(tel)},
    )
    assert response.status_code == 200
    assert not Appointment.objects.exists()


def test_nouveau_rendez_vous_refuse_un_creneau_hors_horaires(client_commercial):
    response = client_commercial.post(
        "/admin/booking/appointment/nouveau/?format=visio",
        {"email": "prospect@exemple.tg", "start": "2030-01-01T03:00:00+00:00"},
    )
    assert response.status_code == 200
    assert not Appointment.objects.exists()


@pytest.fixture
def rdv_proche(commercial):
    """Rendez-vous dans moins de 12 h : le visiteur ne peut plus le déplacer, l'équipe si."""
    visiteur = User.objects.create_user(email="visiteur@exemple.tg")
    fmt = MeetingFormat.objects.get(code="visio")
    start = timezone.now() + timedelta(hours=2)
    return Appointment.objects.create(
        visitor=visiteur, host=commercial, format=fmt, start=start, end=start + fmt.duration
    )


def test_l_equipe_reporte_sous_la_limite_de_12_h(client_commercial, rdv_proche):
    assert not services.can_change(rdv_proche)
    page = client_commercial.get(f"/admin/booking/appointment/{rdv_proche.pk}/reporter/")
    assert page.status_code == 200
    start = premier_creneau(
        rdv_proche.format, exclude_appointment_id=rdv_proche.pk, visitor_id=rdv_proche.visitor_id
    )
    response = client_commercial.post(
        f"/admin/booking/appointment/{rdv_proche.pk}/reporter/", {"start": start}
    )
    assert response.status_code == 302
    rdv_proche.refresh_from_db()
    assert rdv_proche.start.isoformat() == start
    assert rdv_proche.status == Appointment.Status.REPORTE


def test_annuler_depuis_la_fiche_demande_confirmation(client_commercial, rdv_proche):
    url = f"/admin/booking/appointment/{rdv_proche.pk}/annuler/"
    # Un simple lien (GET) ne change rien : il affiche la confirmation.
    assert "Annuler ce rendez-vous ?" in client_commercial.get(url).content.decode()
    rdv_proche.refresh_from_db()
    assert rdv_proche.status == Appointment.Status.CONFIRME
    response = client_commercial.post(url)
    assert response.status_code == 302
    rdv_proche.refresh_from_db()
    assert rdv_proche.status == Appointment.Status.ANNULE


def test_honore_refuse_avant_l_heure(client_commercial, rdv_proche):
    client_commercial.post(f"/admin/booking/appointment/{rdv_proche.pk}/honore/")
    rdv_proche.refresh_from_db()
    assert rdv_proche.status == Appointment.Status.CONFIRME


def test_action_de_la_fiche_refuse_sans_jeton_csrf(commercial, rdv_proche):
    from django.test import Client

    csrf_client = Client(enforce_csrf_checks=True)
    csrf_client.force_login(commercial)
    response = csrf_client.post(f"/admin/booking/appointment/{rdv_proche.pk}/annuler/")
    assert response.status_code == 403
    rdv_proche.refresh_from_db()
    assert rdv_proche.status == Appointment.Status.CONFIRME


def test_semaine_affiche_le_rendez_vous(client_commercial, rdv_proche):
    monday = (rdv_proche.start - timedelta(days=rdv_proche.start.weekday())).date().isoformat()
    html = client_commercial.get(f"/admin/booking/appointment/semaine/?semaine={monday}").content.decode()
    assert f"/admin/booking/appointment/{rdv_proche.pk}/change/" in html


def test_statistiques_par_periode(client_commercial):
    Event.objects.create(name=Event.Name.VISITE, path="/solutions/restauration")
    Event.objects.create(name=Event.Name.SOLUTION, detail="restauration")
    html = client_commercial.get("/admin/analytics/event/?periode=30").content.decode()
    assert "30 jours" in html
    assert "/solutions/restauration" in html
    assert "Commande et paiement" in html
    # Période inconnue : retour à 7 jours.
    assert "7 jours ·" in client_commercial.get("/admin/analytics/event/?periode=abc").content.decode()


def test_contacter_inscrit_l_activite(client_commercial, commercial):
    user = User.objects.create_user(email="p@exemple.tg", phone="+228 90 00 00 00")
    lead = Lead.objects.create(user=user)
    response = client_commercial.get(f"/admin/leads/lead/{lead.pk}/contacter/whatsapp/")
    assert response.status_code == 302
    assert response["Location"] == "https://wa.me/22890000000"
    activity = Activity.objects.get(lead=lead)
    assert (activity.kind, activity.author) == (Activity.Kind.WHATSAPP, commercial)


def test_changer_le_statut_inscrit_l_activite(client_commercial):
    user = User.objects.create_user(email="p@exemple.tg")
    lead = Lead.objects.create(user=user)
    client_commercial.post(
        f"/admin/leads/lead/{lead.pk}/change/",
        {
            "user": user.pk,
            "source": Lead.Source.RESERVATION,
            "need": "",
            "status": Lead.Status.DEVIS_ENVOYE,
            "next_action": "Relancer",
            "next_action_at_0": "",
            "next_action_at_1": "",
            "notes-TOTAL_FORMS": "0",
            "notes-INITIAL_FORMS": "0",
            "activities-TOTAL_FORMS": "0",
            "activities-INITIAL_FORMS": "0",
        },
    )
    lead.refresh_from_db()
    assert lead.status == Lead.Status.DEVIS_ENVOYE
    assert Activity.objects.filter(lead=lead, kind=Activity.Kind.STATUT).exists()
