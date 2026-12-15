from django.contrib.auth.management import create_permissions
from django.db import migrations

from accounts.roles import apply_roles


def roles(apps, schema_editor):
    # Nouvelles permissions (demandes de suppression, journal des actions) : rôles réappliqués.
    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0003_demandes_de_suppression"),
        ("admin", "0003_logentry_add_action_flag_choices"),
        ("assistant", "0003_roles_assistant"),
    ]

    operations = [migrations.RunPython(roles, migrations.RunPython.noop)]
