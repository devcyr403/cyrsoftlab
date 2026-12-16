"""Tout enregistrement d'un réglage ou d'un texte rafraîchit le site ; les textes suivent chaque migration."""

from django.db import transaction
from django.db.models.signals import post_delete, post_migrate, post_save
from django.dispatch import receiver

from .models import (
    Coordonnees,
    Identite,
    InformationsLegales,
    Notifications,
    Referencement,
    SuiviMarketing,
    Texte,
)

SURVEILLES = (Identite, Coordonnees, InformationsLegales, Referencement, Notifications, SuiviMarketing, Texte)


def _rafraichir(**kwargs) -> None:
    from .tasks import rafraichir_site

    transaction.on_commit(rafraichir_site.delay)


for model in SURVEILLES:
    post_save.connect(_rafraichir, sender=model, dispatch_uid=f"contenus-save-{model.__name__}")
    post_delete.connect(_rafraichir, sender=model, dispatch_uid=f"contenus-delete-{model.__name__}")


@receiver(post_migrate, dispatch_uid="contenus-textes")
def textes_apres_migration(sender, app_config=None, **kwargs) -> None:
    if app_config is None or app_config.label != "contenus":
        return
    from .textes import synchroniser

    synchroniser()
