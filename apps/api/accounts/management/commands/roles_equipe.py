from django.apps import apps
from django.core.management.base import BaseCommand

from accounts.roles import apply_roles


class Command(BaseCommand):
    help = "Remet à jour les permissions des groupes Administrateur et Commercial."

    def handle(self, *args, **options):
        apply_roles(apps)
        self.stdout.write(self.style.SUCCESS("Rôles de l'équipe à jour."))
