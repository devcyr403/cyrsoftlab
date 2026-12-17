from django.contrib.auth.management import create_permissions
from django.db import migrations

from accounts.roles import apply_roles


def permissions_et_roles(apps, schema_editor):
    # Les permissions d'un modèle neuf n'existent qu'après post_migrate : on les crée ici, puis on
    # réapplique les rôles (l'administrateur reçoit toutes les permissions de l'application contenus).
    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("contenus", "0003_suivimarketing"),
        ("accounts", "0004_roles_lot_6"),
    ]

    operations = [migrations.RunPython(permissions_et_roles, migrations.RunPython.noop)]
