from datetime import timedelta

import pytest
from django.utils import timezone

from booking import links
from booking.models import Appointment

BASE = "/api/reservation"


@pytest.fixture
def connecte(client, visiteur):
    client.force_login(visiteur)
    return client


def _premier_creneau(client, code="visio", jours=14):
    r = client.get(f"{BASE}/creneaux", {"format": code, "jours": jours})
    assert r.status_code == 200
    return r.json()


def test_formats(client, db):
    codes = [f["code"] for f in client.get(f"{BASE}/formats").json()]
    assert codes == ["visio", "whatsapp", "telephone", "rencontre"]


def test_creneaux_publics(client, hote):
    found = _premier_creneau(client)
    assert found and all(s["start"] < s["end"] for s in found)


def test_format_inconnu(client, hote):
    assert client.get(f"{BASE}/creneaux", {"format": "fax"}).status_code == 404


def test_reservation_exige_une_session(client, hote):
    start = _premier_creneau(client)[0]["start"]
    r = client.post(
        f"{BASE}/rendez-vous", {"format": "visio", "start": start}, content_type="application/json"
    )
    assert r.status_code == 401


def test_parcours_complet(connecte, hote, visiteur):
    creneaux = _premier_creneau(connecte)
    start = creneaux[-1]["start"]
    assert (
        connecte.post(
            f"{BASE}/blocages", {"format": "visio", "start": start}, content_type="application/json"
        ).status_code
        == 201
    )
    r = connecte.post(
        f"{BASE}/rendez-vous",
        {
            "format": "visio",
            "start": start,
            "project": "[DÉMO] Site du restaurant",
            "company": "[DÉMO] Chez Ama",
            "plan": {"sector": "restauration", "tools": ["site"]},
        },
        content_type="application/json",
    )
    assert r.status_code == 201, r.content
    rdv = r.json()
    assert rdv["status"] == "confirme" and rdv["format"]["code"] == "visio"
    visiteur.refresh_from_db()
    assert visiteur.company == "[DÉMO] Chez Ama"

    ics = connecte.get(f"{BASE}/rendez-vous/{rdv['id']}/ics")
    assert ics.status_code == 200 and ics["Content-Type"].startswith("text/calendar")
    assert b"METHOD:REQUEST" in ics.content

    mine = connecte.get(f"{BASE}/rendez-vous").json()
    assert [m["id"] for m in mine] == [rdv["id"]]

    # Le même créneau n'est plus proposé.
    assert start not in [s["start"] for s in _premier_creneau(connecte)]


def test_telephone_obligatoire_pour_un_appel(connecte, hote):
    start = _premier_creneau(connecte, "telephone")[-1]["start"]
    r = connecte.post(
        f"{BASE}/rendez-vous", {"format": "telephone", "start": start}, content_type="application/json"
    )
    assert r.status_code == 400


def test_creneau_pris_renvoie_409(connecte, client, hote, autre_visiteur):
    start = _premier_creneau(connecte)[-1]["start"]
    connecte.post(f"{BASE}/rendez-vous", {"format": "visio", "start": start}, content_type="application/json")
    from django.test import Client

    autre = Client()
    autre.force_login(autre_visiteur)
    r = autre.post(
        f"{BASE}/rendez-vous", {"format": "visio", "start": start}, content_type="application/json"
    )
    assert r.status_code == 409


def test_un_visiteur_ne_voit_pas_le_rendez_vous_d_un_autre(connecte, hote, autre_visiteur, visio):
    start = timezone.now() + timedelta(days=3)
    a = Appointment.objects.create(
        visitor=autre_visiteur, host=hote, format=visio, start=start, end=start + visio.duration
    )
    assert (
        connecte.post(
            f"{BASE}/rendez-vous/{a.public_id}/annuler", {}, content_type="application/json"
        ).status_code
        == 404
    )


def test_lien_signe_annuler_et_reporter(client, hote, visiteur):
    connecte = client
    connecte.force_login(visiteur)
    creneaux = _premier_creneau(connecte)
    r = connecte.post(
        f"{BASE}/rendez-vous",
        {"format": "visio", "start": creneaux[-1]["start"]},
        content_type="application/json",
    )
    a = Appointment.objects.get(public_id=r.json()["id"])
    connecte.logout()

    token = links.make_token(a)
    assert client.get(f"{BASE}/lien/{token}").json()["id"] == str(a.public_id)
    proposes = client.get(f"{BASE}/lien/{token}/creneaux", {"jours": 14}).json()
    # Créneau le plus lointain : l'annulation qui suit reste dans le délai, quelle que soit l'heure du test.
    nouveau = next(s["start"] for s in reversed(proposes) if s["start"] != creneaux[-1]["start"])
    r = client.post(f"{BASE}/lien/{token}/reporter", {"start": nouveau}, content_type="application/json")
    assert r.status_code == 200 and r.json()["status"] == "reporte"
    r = client.post(
        f"{BASE}/lien/{token}/annuler", {"reason": "Empêchement"}, content_type="application/json"
    )
    assert r.status_code == 200 and r.json()["status"] == "annule"
    assert client.get(f"{BASE}/lien/faux-jeton").status_code == 404


def test_annulation_tardive_refusee(connecte, hote, visiteur, visio):
    start = timezone.now() + timedelta(hours=5)
    a = Appointment.objects.create(
        visitor=visiteur, host=hote, format=visio, start=start, end=start + visio.duration
    )
    r = connecte.post(f"{BASE}/rendez-vous/{a.public_id}/annuler", {}, content_type="application/json")
    assert r.status_code == 403
