"""
Données de démonstration d'une semaine pour le tableau de bord, toutes marquées [DÉMO].

Comptes `demo-…@exemple.tg`, prospects à plusieurs étapes, rendez-vous de la semaine et événements de visite.
Rien n'est envoyé : les rendez-vous sont écrits directement, sans e-mail ni Google Agenda.
`--supprimer` retire tout ce que la commande a créé.
"""

from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction
from django.utils import timezone

from analytics.models import Event
from booking.models import Appointment, MeetingFormat
from leads.models import Activity, Lead, Note, Plan
from tableau import dashboard

DEMO = "[DÉMO]"

# (identifiant, prénom, entreprise, secteur, statut, besoin, prochaine action)
PROSPECTS = [
    (
        "restaurant-1",
        "Prospect A",
        "Restaurant",
        "restaurant",
        Lead.Status.NOUVEAU,
        "Commande à table et paiement",
        "",
    ),
    (
        "boutique-1",
        "Prospect B",
        "Boutique",
        "boutique",
        Lead.Status.A_RAPPELER,
        "Vente en ligne le soir",
        "Rappeler",
    ),
    (
        "events-1",
        "Prospect C",
        "Événementiel",
        "events",
        Lead.Status.RDV_FIXE,
        "Billets avec contrôle au scan",
        "",
    ),
    (
        "restaurant-2",
        "Prospect D",
        "Restaurant",
        "restaurant",
        Lead.Status.DEVIS_ENVOYE,
        "Réservations",
        "Relancer",
    ),
    ("boutique-2", "Prospect E", "Boutique", "boutique", Lead.Status.CLIENT, "Prise de rendez-vous", ""),
    ("events-2", "Prospect F", "Événementiel", "events", Lead.Status.PERDU, "Billetterie", ""),
]

# (prospect, jour de la semaine 0-4, heure, format, statut)
RENDEZ_VOUS = [
    ("events-1", 0, time(10), "visio", Appointment.Status.HONORE),
    ("restaurant-2", 1, time(15), "whatsapp", Appointment.Status.CONFIRME),
    ("events-1", 2, time(11), "rencontre", Appointment.Status.DEMANDE),
    ("boutique-1", 3, time(9, 30), "telephone", Appointment.Status.ANNULE),
    ("restaurant-1", 4, time(14), "visio", Appointment.Status.CONFIRME),
]

# Événements de la semaine : (nom, nombre, détail).
EVENEMENTS = [
    (Event.Name.VISITE, 40, ""),
    (Event.Name.ETABLI, 14, ""),
    (Event.Name.SOLUTION, 6, "restauration"),
    (Event.Name.SOLUTION, 4, "evenementiel"),
    (Event.Name.RESERVATION_DEBUT, 7, ""),
    (Event.Name.RESERVATION, 5, ""),
]


def demo_email(key: str) -> str:
    return f"{dashboard.DEMO_PREFIX}{key}{dashboard.DEMO_DOMAIN}"


class Command(BaseCommand):
    help = "Crée (ou supprime avec --supprimer) une semaine de données de démonstration marquées [DÉMO]."

    def add_arguments(self, parser):
        parser.add_argument("--supprimer", action="store_true", help="supprime les données de démonstration")
        parser.add_argument("--membre", help="adresse du membre de l'équipe qui reçoit les rendez-vous")

    def handle(self, *args, supprimer=False, membre=None, **options):
        if supprimer:
            users, events = self.delete()
            self.stdout.write(
                self.style.SUCCESS(f"Supprimé : {users} comptes de démo et {events} événements.")
            )
            return
        User = get_user_model()
        staff = User.objects.filter(is_staff=True, is_active=True)
        host = staff.filter(email__iexact=membre).first() if membre else staff.order_by("pk").first()
        if host is None:
            raise CommandError("Aucun membre de l'équipe pour recevoir les rendez-vous de démo.")
        if dashboard.has_demo_data():
            self.stdout.write(
                "Des données de démo existent déjà : lancez d'abord --supprimer pour les recréer."
            )
            return
        with transaction.atomic():
            created, skipped = self.create(host)
        msg = f"{len(PROSPECTS)} prospects et {created} rendez-vous de démo créés pour {host.email}."
        if skipped:
            msg += f" {skipped} créneau(x) déjà occupé(s) ignoré(s)."
        self.stdout.write(self.style.SUCCESS(msg))

    @staticmethod
    def delete() -> tuple[int, int]:
        User = get_user_model()
        users = User.objects.filter(
            email__startswith=dashboard.DEMO_PREFIX, email__endswith=dashboard.DEMO_DOMAIN
        )
        count = users.count()
        with transaction.atomic():
            Lead.objects.filter(user__in=users).delete()
            users.delete()
            events, _ = Event.objects.filter(path=DEMO).delete()
        return count, events

    def create(self, host) -> tuple[int, int]:
        User = get_user_model()
        now = timezone.now()
        tz = dashboard.team_tz()
        leads = {}
        for key, first, company, sector, status, need, action in PROSPECTS:
            user = User.objects.create_user(
                email=demo_email(key), first_name=first, last_name=DEMO, company=f"{DEMO} {company}"
            )
            plan = Plan.objects.create(user=user, sector=sector, tools=[])
            lead = Lead.objects.create(
                user=user,
                need=f"{DEMO} {need}",
                status=status,
                plan=plan,
                next_action=action,
                next_action_at=now if action else None,
            )
            Note.objects.create(lead=lead, author=host, text=f"{DEMO} Note d'exemple, à supprimer.")
            leads[key] = lead

        monday = dashboard.week_start(now, tz)
        formats = {f.code: f for f in MeetingFormat.objects.all()}
        created = skipped = 0
        for key, day, at, code, status in RENDEZ_VOUS:
            fmt = formats.get(code)
            if fmt is None:
                skipped += 1
                continue
            start = datetime.combine(monday + timedelta(days=day), at, tz)
            lead = leads[key]
            try:
                with transaction.atomic():
                    Appointment.objects.create(
                        visitor=lead.user,
                        host=host,
                        format=fmt,
                        start=start,
                        end=start + fmt.duration,
                        status=status,
                        project=f"{DEMO} {lead.need}",
                        phone="+228 00 00 00 00" if fmt.needs_phone else "",
                        lead=lead,
                    )
            except IntegrityError:
                # Le membre a déjà un vrai rendez-vous sur ce créneau : on ne le touche pas.
                skipped += 1
                continue
            Activity.objects.create(lead=lead, kind=Activity.Kind.RENDEZ_VOUS, summary=f"{DEMO} {fmt.name}")
            created += 1

        events = []
        for name, count, detail in EVENEMENTS:
            events += [Event(name=name, path=DEMO, detail=detail) for _ in range(count)]
        Event.objects.bulk_create(events)
        # Répartis sur les sept derniers jours (auto_now_add impose la date de création).
        for i, event in enumerate(Event.objects.filter(path=DEMO).order_by("pk")):
            Event.objects.filter(pk=event.pk).update(created_at=now - timedelta(hours=(i * 7) % 160))
        return created, skipped
