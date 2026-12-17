# Product

## Register

brand

## Users

Chefs d'entreprise et PME, beaucoup en Afrique francophone (restauration, boutiques, événementiel, services). Ils ne sont pas techniciens. Ils arrivent le plus souvent sur mobile, parfois avec une connexion limitée, souvent pressés. Ils achètent d'abord de la confiance : CyrSoftLab n'a pas encore de références clients publiables, donc la preuve doit venir de ce que le visiteur manipule lui-même.

Leur tâche : comprendre en quelques écrans ce que CyrSoftLab peut fabriquer pour leur activité, voir un aperçu de leur propre outil, puis réserver un échange avec l'équipe.

## Product Purpose

Site vitrine de CyrSoftLab, avec un assistant IA, la réservation de rendez-vous et un tableau de bord. Le visiteur apporte son idée et la voit prendre forme : il choisit son métier, ajoute des outils, regarde le prototype se déplier dans un téléphone pliable, puis emporte son plan et réserve un échange.

Le succès se mesure à la réservation d'un échange avec un plan déjà rempli, pas au temps passé sur la page. L'étendue des services (web, mobile, WhatsApp, paiement, billetterie, 3D, IA) doit se lire comme un seul système autour de l'activité du client, pas comme un « on fait tout ».

## Brand Personality

Confiant, humain, concret. Vouvoiement, phrases courtes, verbes d'action, bénéfice avant technique. Le récit est celui d'un atelier (la Forge) : on montre qu'on fabrique, on ne le dit pas. Aucune emphase, aucun superlatif.

Références de la marque : « Vous avez l'idée. Nous la forgeons, sous vos yeux. » et « Emportez votre plan. » Matière visuelle : braise, lumière chaude, pièces liquides qui se solidifient en interfaces, titres massifs et inclinés.

## Anti-references

- Dégradés bleu-violet, néons froids, texte en dégradé, particules génériques (interdits dans `design-system/project/README.md`).
- Le jargon d'agence : « solutions innovantes de pointe », « révolutionnaire », « leader », listes de frameworks dans les textes de vente.
- Les faux clients, faux témoignages, faux chiffres. Tout exemple porte l'étiquette [DÉMO].
- Le site d'agence en grille de trois cartes identiques, la 3D décorative qui ne démontre rien.
- Les emoji, dans l'interface comme dans l'assistant.

## Design Principles

1. **Montrer qu'on fabrique.** Chaque mouvement et chaque pièce 3D racontent une fabrication ; rien de purement décoratif.
2. **Le mobile d'abord.** La cible est sur un téléphone, souvent modeste. La version légère n'est pas un repli : c'est la version de référence, la 3D vient en plus.
3. **La preuve vient du visiteur.** Pas de références inventées ; des démonstrations étiquetées [DÉMO] que le visiteur manipule.
4. **Une seule chose au premier plan à la fois.** Réserver un échange, parler à l'assistant et lire le contenu ne se disputent pas l'écran.
5. **Chaleureux, jamais bruyant.** Braise et crème chaude, texte lisible en priorité, effets au service de la lecture.

## Accessibility & Inclusion

WCAG 2.2 AA. Contrastes des tokens respectés dans les modes Jour et Nuit. Navigation clavier complète, focus visible. Cibles tactiles de 44 px au moins. `prefers-reduced-motion` : aucun déplacement ni rotation animée, fondus de 120 ms au plus. Appareils modestes et bas débit : 3D remplacée par une version 2D. Sélection jamais signalée par la couleur seule.
