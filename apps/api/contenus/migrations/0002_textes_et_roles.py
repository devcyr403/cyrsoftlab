from django.contrib.auth.management import create_permissions
from django.db import migrations

from accounts.roles import apply_roles


def textes_et_roles(apps, schema_editor):
    # Textes du site créés depuis textes_par_defaut.json (ils suivent ensuite chaque migration).
    from contenus.textes import META, defauts

    Texte = apps.get_model("contenus", "Texte")
    Texte.objects.bulk_create(
        [
            Texte(cle=e["cle"], defaut=e["defaut"], valeur=e["defaut"], **{k: e[k] for k in META})
            for e in defauts()
            if not Texte.objects.filter(cle=e["cle"]).exists()
        ]
    )
    # Rubrique « Site » : permissions données à l'administrateur seulement.
    for config in apps.get_app_configs():
        config.models_module = True
        create_permissions(config, apps=apps, verbosity=0)
        config.models_module = None
    apply_roles(apps)


class Migration(migrations.Migration):
    dependencies = [
        ("contenus", "0001_reglages_et_textes"),
        ("accounts", "0004_roles_lot_6"),
    ]

    operations = [migrations.RunPython(textes_et_roles, migrations.RunPython.noop)]
