"""
Catalogue des effets saisonniers.

Pour ajouter un effet (confettis, feuilles d'automne, pétales) :
1. déclarer ici son type, avec ses valeurs par défaut si elles diffèrent de celles du modèle ;
2. écrire son moteur dans apps/web/lib/effets/<code>.ts et l'inscrire dans apps/web/lib/effets/registre.ts ;
3. générer une migration qui crée la ligne (voir effets/migrations/0002_neige.py).
L'admin, l'API publique, l'aperçu et la réinitialisation n'ont alors rien d'autre à apprendre.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class EffectKind:
    code: str
    label: str
    description: str
    # Valeurs qui remplacent les valeurs par défaut du modèle pour ce type d'effet.
    defaults: Mapping[str, Any] = field(default_factory=dict)


KINDS: dict[str, EffectKind] = {
    "neige": EffectKind(
        code="neige",
        label="Neige",
        description="Chute de flocons légère, sur trois plans de profondeur, avec un souffle de vent.",
    ),
}

CHOICES = [(k.code, k.label) for k in KINDS.values()]
