"""Crée les horaires de départ d'une personne de l'équipe : du lundi au vendredi, 9 h-12 h et 14 h-17 h."""

from datetime import time

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from booking.models import AvailabilityRule, MeetingFormat, Weekday

PLAGES = [(time(9), time(12)), (time(14), time(17))]
JOURS = [Weekday.LUNDI, Weekday.MARDI, Weekday.MERCREDI, Weekday.JEUDI, Weekday.VENDREDI]


class Command(BaseCommand):
    help = "Crée les horaires par défaut (lun-ven, 9-12 h et 14-17 h, tous formats) d'un membre de l'équipe."

    def add_arguments(self, parser):
        parser.add_argument("email", help="adresse du membre de l'équipe qui reçoit les rendez-vous")

    def handle(self, *args, email, **options):
        user = get_user_model().objects.filter(email__iexact=email, is_staff=True).first()
        if user is None:
            raise CommandError(f"Aucun membre de l'équipe avec l'adresse {email}.")
        if AvailabilityRule.objects.filter(host=user).exists():
            self.stdout.write("Des horaires existent déjà pour cette personne : rien n'est changé.")
            return
        formats = list(MeetingFormat.objects.all())
        for day in JOURS:
            for start, end in PLAGES:
                rule = AvailabilityRule.objects.create(host=user, weekday=day, start_time=start, end_time=end)
                rule.formats.set(formats)
        self.stdout.write(self.style.SUCCESS(f"{len(JOURS) * len(PLAGES)} plages créées pour {user.email}."))
