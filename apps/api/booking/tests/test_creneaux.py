from datetime import timedelta

from agenda import google
from booking import slots
from booking.models import Appointment, AvailabilityException, SlotHold

from .conftest import LUNDI, MAINTENANT, at


def heures(found):
    return [f"{s.start:%H:%M}" for s in found]


def test_horaires_du_lundi_avec_delai_minimal(hote, visio):
    found = slots.free_slots(visio, LUNDI, 1, now=MAINTENANT)
    # 9 h et 9 h 30 tombent dans le délai de 4 h ; la dernière visio de la matinée commence à 11 h 30.
    assert heures(found) == [
        "10:00",
        "10:30",
        "11:00",
        "11:30",
        "14:00",
        "14:30",
        "15:00",
        "15:30",
        "16:00",
        "16:30",
    ]


def test_rencontre_d_une_heure(hote, rencontre):
    found = slots.free_slots(rencontre, LUNDI, 1, now=MAINTENANT)
    assert heures(found) == ["10:00", "10:30", "11:00", "14:00", "14:30", "15:00", "15:30", "16:00"]
    assert all(s.end - s.start == timedelta(hours=1) for s in found)


def test_aucun_creneau_le_week_end(hote, visio):
    samedi = LUNDI + timedelta(days=5)
    assert slots.free_slots(visio, samedi, 2, now=MAINTENANT) == []


def test_periode_reservable_de_21_jours(hote, visio):
    assert slots.free_slots(visio, LUNDI + timedelta(days=22), 3, now=MAINTENANT) == []
    assert slots.free_slots(visio, LUNDI + timedelta(days=17), 1, now=MAINTENANT)


def test_exception_retire_les_creneaux(hote, visio):
    AvailabilityException.objects.create(start=at(14), end=at(17), reason="Formation")
    assert heures(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT)) == ["10:00", "10:30", "11:00", "11:30"]


def test_rendez_vous_existant_retire_les_creneaux_qui_le_chevauchent(hote, visiteur, rencontre, visio):
    Appointment.objects.create(visitor=visiteur, host=hote, format=visio, start=at(10, 30), end=at(11))
    found = heures(slots.free_slots(rencontre, LUNDI, 1, now=MAINTENANT))
    assert "10:00" not in found and "10:30" not in found
    assert "11:00" in found


def test_rendez_vous_annule_libere_le_creneau(hote, visiteur, visio):
    Appointment.objects.create(
        visitor=visiteur,
        host=hote,
        format=visio,
        start=at(10),
        end=at(10, 30),
        status=Appointment.Status.ANNULE,
    )
    assert "10:00" in heures(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT))


def test_blocage_d_un_autre_visiteur_masque_le_creneau(hote, visiteur, autre_visiteur, visio):
    SlotHold.objects.create(
        host=hote,
        visitor=autre_visiteur,
        start=at(10),
        end=at(10, 30),
        expires_at=MAINTENANT + timedelta(minutes=5),
    )
    assert "10:00" not in heures(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT, visitor_id=visiteur.pk))
    # Le visiteur qui bloque voit toujours son créneau.
    assert "10:00" in heures(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT, visitor_id=autre_visiteur.pk))


def test_blocage_expire_ne_compte_plus(hote, visiteur, autre_visiteur, visio):
    SlotHold.objects.create(
        host=hote,
        visitor=autre_visiteur,
        start=at(10),
        end=at(10, 30),
        expires_at=MAINTENANT - timedelta(minutes=1),
    )
    assert "10:00" in heures(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT, visitor_id=visiteur.pk))


def test_plages_occupees_de_google_agenda(hote, visio, monkeypatch):
    monkeypatch.setattr(google, "is_configured", lambda: True)
    monkeypatch.setattr(google, "busy", lambda start, end: [(at(15), at(16))])
    found = heures(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT))
    assert "15:00" not in found and "15:30" not in found
    assert "14:30" in found and "16:00" in found


def test_panne_de_google_agenda_n_empeche_pas_le_calcul(hote, visio, monkeypatch):
    def panne(start, end):
        raise RuntimeError("réseau")

    monkeypatch.setattr(google, "is_configured", lambda: True)
    monkeypatch.setattr(google, "busy", panne)
    assert len(slots.free_slots(visio, LUNDI, 1, now=MAINTENANT)) == 10


def test_format_desactive_sans_creneau(hote, visio):
    visio.active = False
    visio.save()
    assert slots.free_slots(visio, LUNDI, 1, now=MAINTENANT) == []
