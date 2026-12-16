"""Synchronisation des textes du site avec les textes d'origine exportés par le site (JSON versionné)."""

from __future__ import annotations

import json
from pathlib import Path

from django.db import transaction

DEFAUTS_PATH = Path(__file__).with_name("textes_par_defaut.json")
META = ["rubrique", "libelle", "ordre", "multiligne", "markdown", "longueur_max"]


def defauts() -> list[dict]:
    return json.loads(DEFAUTS_PATH.read_text(encoding="utf-8"))


@transaction.atomic
def synchroniser() -> dict[str, int]:
    """
    Crée les textes nouveaux, met à jour libellés et textes d'origine, retire ceux qui n'existent plus.
    Un texte que l'équipe n'a pas modifié suit le nouveau texte d'origine ; un texte modifié est gardé.
    Écritures groupées : un seul rafraîchissement du site à la fin, pas un par texte.
    """
    from .models import Texte

    entrees = {e["cle"]: e for e in defauts()}
    existants = {t.cle: t for t in Texte.objects.all()}
    nouveaux, modifies = [], []
    for cle, e in entrees.items():
        t = existants.get(cle)
        if t is None:
            nouveaux.append(Texte(cle=cle, defaut=e["defaut"], valeur=e["defaut"], **{k: e[k] for k in META}))
            continue
        change = False
        if t.defaut != e["defaut"]:
            if t.valeur in ("", t.defaut):
                t.valeur = e["defaut"]
            t.defaut = e["defaut"]
            change = True
        for k in META:
            if getattr(t, k) != e[k]:
                setattr(t, k, e[k])
                change = True
        if change:
            modifies.append(t)
    obsoletes = [c for c in existants if c not in entrees]
    Texte.objects.bulk_create(nouveaux)
    Texte.objects.bulk_update(modifies, ["defaut", "valeur", *META])
    Texte.objects.filter(cle__in=obsoletes).delete()
    bilan = {"crees": len(nouveaux), "maj": len(modifies), "retires": len(obsoletes)}
    if any(bilan.values()):
        from .tasks import rafraichir_site

        transaction.on_commit(rafraichir_site.delay)
    return bilan


def surcharges() -> dict[str, str]:
    """Textes modifiés par l'équipe (clé → texte), envoyés au site."""
    from .models import Texte

    return {t.cle: t.valeur for t in Texte.objects.only("cle", "valeur", "defaut") if t.modifie}
