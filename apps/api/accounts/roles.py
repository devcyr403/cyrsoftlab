"""Rôles de l'équipe : permissions de chaque groupe (migration et commande `roles_equipe`)."""

ADMINISTRATEUR = "Administrateur"
COMMERCIAL = "Commercial"

# (application, modèle) -> actions permises au commercial.
COMMERCIAL_PERMISSIONS = {
    ("booking", "appointment"): ["view", "add", "change"],
    ("booking", "availabilityrule"): ["view", "add", "change", "delete"],
    ("booking", "availabilityexception"): ["view", "add", "change", "delete"],
    ("leads", "lead"): ["view", "add", "change"],
    ("leads", "plan"): ["view"],
    ("leads", "note"): ["view", "add", "change", "delete"],
    ("leads", "activity"): ["view", "add"],
    ("accounts", "user"): ["view"],
    ("analytics", "event"): ["view"],
    ("assistant", "conversation"): ["view"],
    ("assistant", "message"): ["view"],
}

# L'administrateur a tout sur les applications du projet et sur l'équipe.
ADMIN_APPS = [
    "accounts",
    "auth",
    "booking",
    "leads",
    "agenda",
    "notifications",
    "analytics",
    "assistant",
    "effets",
    "contenus",
    "admin",
    "mfa",
    "account",
]


def apply_roles(apps) -> None:
    Group = apps.get_model("auth", "Group")
    Permission = apps.get_model("auth", "Permission")

    admin, _ = Group.objects.get_or_create(name=ADMINISTRATEUR)
    admin.permissions.set(Permission.objects.filter(content_type__app_label__in=ADMIN_APPS))

    commercial, _ = Group.objects.get_or_create(name=COMMERCIAL)
    codenames = []
    for (app, model), actions in COMMERCIAL_PERMISSIONS.items():
        codenames += [(app, f"{action}_{model}") for action in actions]
    perms = [
        p
        for p in Permission.objects.filter(content_type__app_label__in={a for a, _ in codenames})
        if (p.content_type.app_label, p.codename) in set(codenames)
    ]
    commercial.permissions.set(perms)
