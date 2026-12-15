import threading
from datetime import timedelta

import pytest
from django.db import IntegrityError, connection, transaction

from booking import services
from booking.models import Appointment, SlotHold
from leads.models import Lead

from .conftest import LUNDI, MAINTENANT, at

MARDI = LUNDI + timedelta(days=1)


def mardi(hour: int, minute: int = 0):
    return at(hour, minute, day=MARDI)


def test_reservation_confirmee_avec_prospect_et_plan(hote, visiteur, visio):
    a = services.book(
        visiteur, visio, at(10), project="Caisse du restaurant", phone="+22890000000",
        plan={"sector": "restauration", "tools": ["caisse"]}, now=MAINTENANT,
    )  # fmt: skip
    assert a.status == Appointment.Status.CONFIRME
    assert a.host == hote and a.end == at(10, 30)
    lead = Lead.objects.get(appointments=a)
    assert lead.need == "Caisse du restaurant" and lead.plan.tools == ["caisse"]
    visiteur.refresh_from_db()
    assert visiteur.phone == "+22890000000"


def test_la_reservation_reprend_le_prospect_de_l_assistant(hote, visiteur, visio):
    ouvert = Lead.objects.create(user=visiteur, need="[DÉMO] Réservations", source=Lead.Source.ASSISTANT)
    a = services.book(visiteur, visio, at(10), project="Caisse", now=MAINTENANT)
    assert Lead.objects.count() == 1
    ouvert.refresh_from_db()
    assert a.lead == ouvert and ouvert.status == Lead.Status.RDV_FIXE
    assert ouvert.need == "[DÉMO] Réservations\n\nCaisse"

    # Un second rendez-vous crée un prospect « réservation » : celui de l'assistant a déjà le sien.
    services.book(visiteur, visio, at(11), now=MAINTENANT)
    assert Lead.objects.filter(source=Lead.Source.RESERVATION).count() == 1


def test_rencontre_reste_demandee(hote, visiteur, rencontre):
    a = services.book(visiteur, rencontre, at(14), now=MAINTENANT)
    assert a.status == Appointment.Status.DEMANDE
    services.confirm(a)
    assert a.status == Appointment.Status.CONFIRME


def test_creneau_deja_pris(hote, visiteur, autre_visiteur, visio):
    services.book(visiteur, visio, at(10), now=MAINTENANT)
    with pytest.raises(services.SlotUnavailable):
        services.book(autre_visiteur, visio, at(10), now=MAINTENANT)


def test_horaire_hors_grille_refuse(hote, visiteur, visio):
    with pytest.raises(services.SlotUnavailable):
        services.book(visiteur, visio, at(10, 10), now=MAINTENANT)
    with pytest.raises(services.SlotUnavailable):
        services.book(visiteur, visio, at(7), now=MAINTENANT)  # dans le délai minimal


def test_blocage_reserve_le_creneau_au_visiteur(hote, visiteur, autre_visiteur, visio):
    hold = services.hold_slot(visiteur, visio, at(10), now=MAINTENANT)
    assert hold.expires_at == MAINTENANT + timedelta(minutes=5)
    with pytest.raises(services.SlotUnavailable):
        services.hold_slot(autre_visiteur, visio, at(10), now=MAINTENANT)
    services.book(visiteur, visio, at(10), now=MAINTENANT)
    assert not SlotHold.objects.exists()


def test_un_seul_blocage_par_visiteur(hote, visiteur, visio):
    services.hold_slot(visiteur, visio, at(10), now=MAINTENANT)
    services.hold_slot(visiteur, visio, at(11), now=MAINTENANT)
    assert list(SlotHold.objects.values_list("start", flat=True)) == [at(11)]


def test_contrainte_d_exclusion_en_base(hote, visiteur, autre_visiteur, visio):
    Appointment.objects.create(visitor=visiteur, host=hote, format=visio, start=at(10), end=at(10, 30))
    with pytest.raises(IntegrityError), transaction.atomic():
        Appointment.objects.create(
            visitor=autre_visiteur, host=hote, format=visio, start=at(10, 15), end=at(10, 45)
        )
    # Un rendez-vous annulé ne bloque plus la place.
    Appointment.objects.filter(visitor=visiteur).update(status=Appointment.Status.ANNULE)
    Appointment.objects.create(
        visitor=autre_visiteur, host=hote, format=visio, start=at(10, 15), end=at(10, 45)
    )


@pytest.mark.django_db(transaction=True)
def test_deux_reservations_simultanees_une_seule_passe(hote, visiteur, autre_visiteur, visio):
    results = []
    barrier = threading.Barrier(2)

    def reserver(user):
        barrier.wait()
        try:
            services.book(user, visio, at(10), now=MAINTENANT)
            results.append("ok")
        except services.SlotUnavailable:
            results.append("pris")
        finally:
            connection.close()

    threads = [threading.Thread(target=reserver, args=(u,)) for u in (visiteur, autre_visiteur)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(results) == ["ok", "pris"]
    assert Appointment.objects.count() == 1


def test_report_change_l_horaire_et_la_version(hote, visiteur, visio):
    a = services.book(visiteur, visio, mardi(10), now=MAINTENANT)
    services.reschedule(a, mardi(11), now=MAINTENANT)
    a.refresh_from_db()
    assert (a.start, a.status, a.sequence) == (mardi(11), Appointment.Status.REPORTE, 1)


def test_report_sur_un_creneau_qui_chevauche_l_ancien(hote, visiteur, rencontre):
    a = services.book(visiteur, rencontre, mardi(10), now=MAINTENANT)
    services.reschedule(a, mardi(10, 30), now=MAINTENANT)
    assert a.start == mardi(10, 30) and a.status == Appointment.Status.DEMANDE


def test_annulation_impossible_a_moins_de_12_heures(hote, visiteur, visio):
    a = services.book(visiteur, visio, mardi(16), now=MAINTENANT)
    assert services.can_change(a, MAINTENANT)
    trop_tard = mardi(16) - timedelta(hours=11)
    assert not services.can_change(a, trop_tard)
    with pytest.raises(services.ChangeNotAllowed):
        services.cancel(a, now=trop_tard)
    with pytest.raises(services.ChangeNotAllowed):
        services.reschedule(a, mardi(16, 30), now=trop_tard)
    # L'équipe peut toujours annuler.
    services.cancel(a, by_team=True, reason="Imprévu")
    assert a.status == Appointment.Status.ANNULE and a.sequence == 1


def test_rendez_vous_annule_ne_se_modifie_plus(hote, visiteur, visio):
    a = services.book(visiteur, visio, mardi(16), now=MAINTENANT)
    services.cancel(a, now=MAINTENANT)
    with pytest.raises(services.ChangeNotAllowed):
        services.cancel(a, now=MAINTENANT)


def test_notification_apres_validation(hote, visiteur, visio, django_capture_on_commit_callbacks, mailoutbox):
    with django_capture_on_commit_callbacks(execute=True):
        services.book(visiteur, visio, at(10), now=MAINTENANT)
    assert sorted(m.to[0] for m in mailoutbox) == ["equipe@exemple.tg", "visiteur@exemple.tg"]
