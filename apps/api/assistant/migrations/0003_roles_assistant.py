from django.db import migrations

from accounts.roles import apply_roles


def roles(apps, schema_editor):
    # Les permissions de l'assistant viennent d'être créées : on réapplique les rôles.
    from django.contrib.auth.management import create_permissions

    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("assistant", "0002_connaissances_initiales"),
        ("accounts", "0002_roles_equipe"),
        ("notifications", "0002_assistant_et_rappels"),
        ("booking", "0003_rappels"),
        ("analytics", "0002_etape_assistant"),
    ]

    operations = [migrations.RunPython(roles, migrations.RunPython.noop)]
