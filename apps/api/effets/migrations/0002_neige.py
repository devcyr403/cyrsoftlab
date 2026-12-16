from django.contrib.auth.management import create_permissions
from django.db import migrations

from accounts.roles import apply_roles


def creer_neige(apps, schema_editor):
    # Ligne de la neige, désactivée : l'administrateur l'active depuis Réglages, Effets saisonniers.
    SeasonalEffect = apps.get_model("effets", "SeasonalEffect")
    SeasonalEffect.objects.get_or_create(kind="neige")
    # Permissions du nouveau modèle, puis rôles réappliqués (l'administrateur gère les effets).
    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("effets", "0001_initial"),
        ("accounts", "0004_roles_lot_6"),
    ]

    operations = [migrations.RunPython(creer_neige, migrations.RunPython.noop)]
