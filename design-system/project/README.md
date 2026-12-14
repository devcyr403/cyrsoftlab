La Forge est l'univers visuel de la plateforme vitrine de CyrSoftLab. Le récit reste celui de l'atelier : le visiteur apporte son idée et la voit prendre forme sous ses yeux. La matière, elle, est celle d'une forge : une lumière de braise, des pièces liquides et brillantes qui se solidifient en interfaces, des titres massifs et inclinés. Chaque règle ci-dessous sert ce récit : **montrer qu'on fabrique, ne pas le dire**.

## Voix et contenu

- **Vouvoiement**, phrases courtes, verbes d'action. On parle au chef d'entreprise, pas à un développeur : « Vos clients commandent et paient depuis leur téléphone », jamais « Application React avec API de paiement ».
- **Le bénéfice d'abord**, la technique seulement si on la demande. Pas de liste de langages ou de frameworks dans les textes de vente.
- **Ton confiant, humain, sans emphase.** Pas de « révolutionnaire », « solutions innovantes de pointe », « leader ». Exemples de la marque : « Vous avez l'idée. Nous la forgeons, sous vos yeux. » · « Emportez votre plan. »
- **Honnêteté absolue sur les preuves.** Aucun client, témoignage, chiffre ou projet inventé. Tout exemple porte `Tag` en `kind="demo"` ([DÉMO]). Les puces `StatChip` ne montrent que des chiffres vrais sur CyrSoftLab (durées, étapes). Les réalisations s'appellent « Prototypes de l'atelier » tant qu'il n'y a pas de cas réels publiables.
- **Casse** : majuscule en début de phrase uniquement, titres et boutons compris. Les capitales sont réservées au style `annotation`.
- **Pas d'emoji**, ni dans l'interface, ni dans l'assistant.
- **L'assistant** commente ce que le visiteur construit, pose une question à la fois, dit qu'il est un assistant et propose toujours de parler à l'équipe.

## Couleurs

Deux modes, **Nuit** et **Jour**, de même rang : les mêmes noms de tokens servent dans les deux, et chaque composant est vérifié dans les deux.

- **Choix du mode** : le site suit la préférence de l'appareil (`prefers-color-scheme`) ; sans préférence, il s'ouvre en Nuit, le mode signature. Le visiteur bascule avec `ThemeToggle` dans l'en-tête, et son choix est retenu.
- **Nuit** : la forge la nuit, braise sur fond presque noir. **Jour** : la même forge en plein jour, lumière pêche sur fond crème, encre brun foncé. On ne réserve pas un mode à une partie du site : réservation, assistant et tableau de bord existent dans les deux.
- **Les sections immersives** (ouverture, prototype vivant, conclusion) se posent sur le foyer, classe `cs-stage` : une tache de lumière en haut à droite (`hearth-core`) qui s'éteint vers `hearth-mid`, `hearth-edge` puis `bg`. Il suit le mode. Les sections de lecture se posent sur `bg`.
- Panneaux pleins sur `bg-raised`, zones en retrait sur `bg-sunken`, cartes posées sur un dégradé en verre teinté : `glass` + `gradient-glass` + `blur-glass`, liseré `glass-line`.
- Texte en `ink`, secondaire en `ink-muted`. Les deux tiennent 4,5:1 sur toutes les surfaces, y compris une carte en verre posée sur le cœur du foyer, dans les deux modes.
- **`ember` (la braise) est la couleur de marque** dans les deux modes : aplats d'action, étape en cours, créneau choisi, cœur des formes 3D. Son libellé est toujours en `on-ember`. Pour un mot ou un lien orange, utiliser `ember-text`.
- **`gradient-ember`** (ambre, braise, magenta) est la matière liquide : formes 3D, `SolutionCard`, avatar de l'assistant. Jamais en texte : pas de texte en dégradé.
- `amber` est le reflet (point lumineux, unités des chiffres), `magenta` la fin du dégradé : ni l'un ni l'autre n'indique un état.
- **`live` (vert) veut dire « ça fonctionne »** : pastille « En service », automatisation, étapes faites. Messages de l'assistant sur `live-wash`.
- Bordures de champs, cases et créneaux en `line-strong` (3:1). `glass-line` est décoratif.
- `danger` et `caution` s'accompagnent toujours d'un mot (« Erreur : … », « Bientôt complet »).
- Le passage d'un mode à l'autre est un fondu des couleurs sur `duration-base`, jamais un flash.
- Interdits : dégradés bleu-violet, néons froids, texte en dégradé, particules génériques.

## Typographie

- **Titres en Bricolage Grotesque** (famille `display`), graisse 700 à 800, approche serrée : `display-xl` pour l'accroche d'ouverture (une par page), `display-l` pour un chapitre, puis `heading-1` à `heading-3`, et `stat` pour les chiffres des puces.
- **Le titre incliné** est la signature de la marque : dans une `SolutionCard` ou un écran de l'appareil pliable, un titre `display-l` pivote de -6°. Une seule inclinaison par écran.
- **Texte en Geist** (famille `sans`) : `lead` sous un titre de chapitre, `body` pour le courant, `body-s` pour les aides, `label` pour boutons et libellés.
- **Annotations en Geist Mono** (famille `mono`) : `annotation`, en capitales, pour les numéros d'étape, les unités et [DÉMO] ; `code` pour les valeurs techniques montrées dans les démos.
- Les trois familles viennent de Google Fonts (chargées par `components/bundle.css`). Sur mobile : `display-xl` à 60px, `display-l` à 44px, `heading-1` à 34px.
- Longueur de ligne : 60 à 70 caractères pour `body`, 56 au plus pour `lead`.

## Espacement, rayons et mise en page

- Grille de 4px : `space-1` à `space-32`. Cartes en verre à `space-6`, `SolutionCard` à `space-8`, marges latérales `space-8` (mobile) et `space-16` (desktop), écart entre chapitres `space-24` (mobile) et `space-32` (desktop).
- Rayons d'objet tenu en main : `radius-sm` pour champs et étiquettes, `radius-md` pour cartes outil et bulles, `radius-lg` pour `SolutionCard` et panneaux, `radius-xl` pour les écrans de l'appareil pliable, `radius-pill` pour tous les boutons, créneaux et puces.
- Compositions asymétriques et en profondeur : un grand objet (l'appareil, une forme liquide) déborde du cadre, le texte tient sur une colonne étroite. Éviter les grilles de trois cartes identiques répétées.
- Ombres : `shadow-float` pour ce qui flotte (dock, appareil, modale), `shadow-glow` pour le halo chaud sous un élément `ember`.

## Les signatures de la Forge

- **Le prototype dans un appareil pliable** : le prototype vivant s'affiche dans un téléphone pliable (écrans en `radius-xl`, `shadow-float`) qui se déplie quand le visiteur ajoute des outils. Un écran montre l'outil, l'autre son plan. Sur mobile, un seul écran, qu'on fait glisser.
- **Les formes liquides** : des pièces 3D brillantes en `gradient-ember`, avec un reflet clair en haut à gauche. Elles flottent dans les sections immersives et se figent en interface quand on s'en approche. Version 2D (CSS ou SVG) sur les appareils modestes et en bas débit.
- **Le bouton pilule** : `pill` avec la pastille `ember` qui porte la flèche ; la flèche pivote au survol.
- **Les puces de chiffres** (`StatChip`) en verre ou sur `gradient-ember`, avec l'unité en `amber`.
- **Le foyer** : le dégradé de `cs-stage` se déplace doucement avec le défilement, pour que la lumière suive le visiteur de chapitre en chapitre.

## Mouvement

- Chaque mouvement raconte une fabrication : une pièce liquide qui se pose, un appareil qui se déplie, une interface qui se remplit. Pas d'animation décorative.
- Durées : `duration-quick` (survol, pression), `duration-base` (emboîtement, ouverture de l'assistant), `duration-unfold` (dépliage de l'appareil, passage de chapitre). Courbes : `ease-settle` pour ce qui se pose, `ease-unfold` pour les dépliages et transitions.
- Le curseur (desktop) attire légèrement les formes liquides proches ; au tactile, elles réagissent à l'inclinaison si elle est disponible.
- **`prefers-reduced-motion`** : aucun déplacement, aucune rotation animée, aucun dépliage ; fondus de 120ms au plus. Le titre incliné reste incliné (c'est une mise en page, pas une animation).
- Appareils modestes et bas débit : formes liquides en 2D, une seule à la fois, pas de flou d'arrière-plan.

## États et accessibilité

- Focus clavier : anneau `focus` plein de 2px, décalé de 2px, sur tout élément interactif (classe `cs-focusable`).
- Survol : halo `shadow-glow` sur les éléments `ember` et `pill`, élévation de 4px sur les cartes outil. Pression : réduction à 98 %.
- Sélection : jamais par la couleur seule (coche pleine et « Ajouté : … » sur `ToolCard`, « fait » et « en cours » sur `Stepper`).
- Désactivé : opacité 50 % ; un créneau complet est barré, en pointillés, et annoncé « complet ».
- Cibles tactiles de 44px au moins sur mobile.

## Iconographie et logo

- **Aucun logo n'a été fourni** : le nom CyrSoftLab se compose en Bricolage Grotesque 800, en `ink`. L'avatar de l'assistant est un « C » sur une pastille `gradient-ember`.
- **Aucun jeu d'icônes n'a été fourni.** Proposition à valider : Lucide, trait de 1,75px, taille 20px, couleur héritée du texte. Les flèches d'action sont le caractère « → » dans la pastille du bouton.
- Aucune photo de personne réelle présentée comme client. Les photos d'ambiance, s'il y en a, sont étalonnées chaud (ombres brunes, hautes lumières ambrées).

## Composants

`ThemeToggle`, `Button`, `Tag`, `StatChip`, `SolutionCard`, `ToolCard`, `Stepper`, `AssistantMessage`, `Field`, `OtpInput`, `SlotPicker` : chargés par `components/bundle.js` sous `window.CyrSoftLab`, stylés par `components/bundle.css` (classes `cs-…`). Envelopper une section immersive dans `cs-stage` pour obtenir le foyer du mode en cours. Lire le README de chaque composant avant de l'utiliser.
