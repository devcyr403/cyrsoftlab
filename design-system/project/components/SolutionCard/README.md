Grande carte en dégradé liquide qui présente une solution métier, avec un titre incliné : la pièce maîtresse de la section « Solutions ».

## Ce que fournit le consommateur
- `sector` : à qui ça s'adresse (« Restauration »).
- `title` : 2 à 4 mots, affichés en 60px (style `display-l` resserré) inclinés de -6°.
- `benefit` : la promesse en une phrase, sans technologie.
- `stats` : 0 à 2 puces de chiffres vrais (durée, étapes).
- `action` : le libellé du bouton ; `demo` quand la carte montre un exemple.

## Comportement
Fond `gradient-ember`, formes liquides en relief en haut à droite, halo `shadow-glow`. Texte en `on-ember`. Sur mobile, le titre passe à 44px et la rotation reste.

## À éviter
- Plus d'une SolutionCard par rangée sur mobile, plus de deux sur desktop.
- Mettre un portrait de vrai client dedans.
