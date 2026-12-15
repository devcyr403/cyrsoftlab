from django.contrib.auth.management import create_permissions
from django.db import migrations

from accounts.roles import apply_roles


def creer_roles(apps, schema_editor):
    # Les permissions n'existent qu'après la migration complète : on les crée ici d'abord.
    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
        ("auth", "0012_alter_user_first_name_max_length"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("booking", "0002_valeurs_initiales"),
        ("leads", "0002_suivi_des_prospects"),
        ("agenda", "0001_initial"),
        ("notifications", "0001_initial"),
        ("analytics", "0001_initial"),
    ]

    operations = [migrations.RunPython(creer_roles, migrations.RunPython.noop)]
