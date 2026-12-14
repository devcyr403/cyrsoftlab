L'Atelier est l'univers de la plateforme vitrine de CyrSoftLab : le visiteur apporte son idée et la voit prendre forme, du trait de crayon à l'interface finie. Chaque règle ci-dessous sert ce récit : **montrer qu'on fabrique, ne pas le dire**.

## Voix et contenu

- **Vouvoiement**, phrases courtes, verbes d'action. On parle au chef d'entreprise, pas à un développeur : « Vos clients commandent et paient depuis leur téléphone », jamais « Application React avec API de paiement ».
- **Le bénéfice d'abord**, la technique seulement si on la demande. Pas de liste de langages ou de frameworks dans les textes de vente.
- **Ton confiant, humain, sans emphase.** Pas de « révolutionnaire », « solutions innovantes de pointe », « leader ». Exemples de la marque : « Vous avez l'idée. Nous fabriquons ce qui la fait tourner. » · « Emportez votre plan. »
- **Honnêteté absolue sur les preuves.** Aucun client, témoignage, chiffre ou projet inventé. Tout exemple porte le composant `Tag` en `kind="demo"` ([DÉMO]). Les réalisations s'appellent « Prototypes de l'atelier » tant qu'il n'y a pas de cas réels publiables.
- **Casse** : majuscule en début de phrase uniquement, y compris dans les titres et les boutons. Les capitales sont réservées au style `annotation`.
- **Pas d'emoji**, ni dans l'interface, ni dans l'assistant.
- **L'assistant** s'appelle le « chef d'atelier » : il commente ce que le visiteur construit, pose une question à la fois, dit qu'il est un assistant et propose toujours de parler à l'équipe.

## Couleurs

Deux thèmes : **Papier** (par défaut) et **Atelier de nuit**. Les mêmes noms de tokens servent dans les deux.

- Fond de page `paper` ; cartes, champs, assistant et dock sur `paper-raised` ; zones en retrait sur `paper-sunken`.
- Texte en `ink`, secondaire en `ink-muted`. Les deux tiennent 4,5:1 sur les trois surfaces, dans les deux thèmes.
- **`signal` (orange atelier) est rare et précieux** : l'action principale, le trait du crayon, la brique active. En aplat seulement, avec son libellé en `on-signal`. Pour un mot ou un lien orange, utiliser `signal-text`.
- **`circuit` (vert) veut dire « ça fonctionne »** : automatisation, IA, succès, étapes faites. Messages de l'assistant sur `circuit-wash`.
- **`circuit-glow`** est réservé aux lignes et nœuds lumineux de la section IA et automatisation (le motif des connexions). Jamais du texte.
- Traits de construction et séparateurs en `graphite` ; dès qu'un trait délimite un contrôle (champ, carte cliquable), passer à `line-strong`.
- `danger` et `caution` s'accompagnent toujours d'un mot (« Erreur : … », « Bientôt complet ») : la couleur ne porte jamais l'information seule.
- Interdits : dégradés bleu-violet, néons, fonds sombres à particules génériques. La profondeur vient des traits, pas des effets.

## Typographie

- **Titres en Fraunces** (famille `display`) : `display-xl` pour l'accroche d'ouverture (une seule par page), `display-l` pour un chapitre, puis `heading-1` à `heading-3`. L'axe de graisse de Fraunces peut « respirer » au survol des titres de chapitre (de 380 à 450).
- **Texte en Geist** (famille `sans`) : `lead` sous un titre de chapitre, `body` pour le courant, `body-s` pour les aides, `label` pour boutons et libellés.
- **Annotations en Geist Mono** (famille `mono`) : `annotation`, en capitales, pour les cotes, numéros d'étape et [DÉMO] ; `code` pour les valeurs techniques montrées dans les démos.
- Les trois familles viennent de Google Fonts (chargées par `components/bundle.css`). Sur mobile, réduire `display-xl` à 56px, `display-l` à 40px et `heading-1` à 32px.
- Longueur de ligne : 60 à 70 caractères pour `body`, 60 au plus pour `lead`.

## Espacement, rayons et mise en page

- Grille de 4px : `space-1` à `space-32`. Padding des cartes `space-6`, marges latérales `space-8` (mobile) et `space-16` (desktop), écart entre chapitres `space-24` (mobile) et `space-32` (desktop).
- Rayons : `radius-xs` pour étiquettes et cotes, `radius-sm` pour boutons et champs, `radius-md` pour cartes et bulles, `radius-lg` pour le dock et les panneaux, `radius-pill` pour créneaux et pastilles.
- Compositions asymétriques : le texte sur une colonne étroite, l'établi (le prototype) sur la plus large. Éviter les grilles de trois cartes identiques répétées section après section.
- Une seule ombre, `shadow-float`, pour ce qui flotte (dock du prototype vivant, assistant ouvert, menus).

## Le motif de l'atelier

- **Traits de construction** : lignes `graphite` de 1px, repères de coupe (deux équerres `signal` aux angles d'un élément actif, voir `ToolCard`), cotes en `annotation`.
- **Du croquis à l'interface** : un élément apparaît d'abord en trait (`graphite`), puis se remplit (surfaces et couleurs) sur `duration-draw` avec `ease-draw`.
- **Le prototype vivant** : un dock `paper-raised`, `radius-lg`, `shadow-float`, ancré en bas d'écran, qui s'enrichit à chaque outil ajouté.
- **Les connexions** (section IA uniquement) : lignes `circuit-glow` qui relient les briques ; un message entre, est traité, une action sort.

## Mouvement

- Chaque mouvement raconte une fabrication : un trait qui se trace, une pièce qui s'emboîte, une interface qui se remplit. Pas d'animation décorative.
- Durées : `duration-quick` (survol, pression), `duration-base` (emboîtement, ouverture de l'assistant), `duration-draw` (tracés). Courbes : `ease-settle` pour ce qui se pose, `ease-draw` pour les tracés et transitions de chapitre.
- Le curseur est un crayon : un trait éphémère `signal` le suit et s'accroche aux éléments interactifs. Désactivé au tactile.
- **`prefers-reduced-motion`** : aucun déplacement, aucun tracé ; les éléments apparaissent par fondu de 120ms au plus et le prototype se met à jour sans animation.
- Appareils modestes et bas débit : la 3D (briques du prototype) passe en 2D animée, avec le même récit.

## États et accessibilité

- Focus clavier : anneau `focus` plein de 2px, décalé de 2px, sur tout élément interactif (classe `cs-focusable`).
- Survol des boutons : la flèche avance de 3px, le bouton `signal` creuse son ombre intérieure. Pression : descente de 1px.
- Désactivé : opacité 50 % et curseur interdit ; un créneau complet est barré et en pointillés, et annoncé « complet ».
- Cibles tactiles de 44px au moins sur mobile.

## Iconographie et logo

- **Aucun logo n'a été fourni** : le nom CyrSoftLab se compose en Fraunces (`heading-3` ou plus), en `ink`. L'avatar de l'assistant est un « C » en Fraunces sur `ink`.
- **Aucun jeu d'icônes n'a été fourni.** Proposition à valider : Lucide, trait de 1,5px, taille 20px, couleur héritée du texte. Les flèches d'action sont le caractère « → ».

## Composants

`Button`, `Tag`, `Field`, `OtpInput`, `ToolCard`, `Stepper`, `AssistantMessage`, `SlotPicker` : chargés par `components/bundle.js` sous `window.CyrSoftLab`, stylés par `components/bundle.css` (classes `cs-…`). Lire le README de chaque composant avant de l'utiliser.
