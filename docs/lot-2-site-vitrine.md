# Lot 2 : site vitrine

Objectif : le site public complet, du premier écran au pied de page, dans les deux modes, avec l'ouverture 3D et sa version légère, aux cibles de performance et d'accessibilité de `docs/phase-3-architecture.md` sur mobile. Réservation, comptes et assistant restent hors périmètre (lots 3 et 5).

Branche : `lot-2/site-vitrine`, partie de `lot-1/fondations` (à rebaser sur `main` après validation du lot 1).

Références : `maquettes/project/Main.dc.html`, `Mobile.dc.html`, `Solutions.dc.html`, `Methode.dc.html`, `IA.dc.html`, `Fin.dc.html`, et `prototype-3d/index.html`. Les textes viennent des maquettes.

## Décisions prises avec Dev (15 décembre 2026)

- Pas de badge « Assistant en ligne » tant que l'assistant ne fonctionne pas (lot 5) : l'étiquette `live` signale ce qui marche réellement.
- « Réserver un échange » et « Parler à l'assistant » mènent à une page `/reserver` qui annonce la réservation en ligne sans la simuler. « Tester le prototype » devient « Bientôt » (aucun prototype en ligne).
- Coordonnées et identité légale lues dans des variables d'environnement du site ; un champ vide n'est pas affiché. La politique de confidentialité porte la mention « à faire valider par un juriste ».
- Français seulement, URL en français.
- Trois métiers dans l'établi : restaurant, boutique, événements.
- 3D chargée automatiquement sur ordinateur seulement ; sur mobile, version légère avec le bouton « Version 3D » (validé le 15 décembre, après mesure).

## 1. Composants du design system

Repris de `design-system/project/components/` avec les mêmes noms et variantes : `SolutionCard`, `ToolCard`, `StatChip`, `AssistantMessage`, `Stepper`. Les couleurs viennent uniquement des tokens.

## 2. Page d'accueil

Une page, six chapitres, dans l'ordre des maquettes :

1. **Ouverture** (`#top`, foyer `cs-stage`) : titre `display-xl`, chapeau, boutons « Construire mon prototype » et « Voir comment on travaille », téléphone pliable (3D ou version légère).
2. **L'établi** (`#etabli`) : choix du métier, trois `ToolCard` par métier, message de l'assistant scripté (texte fixe, pas d'IA), dock « Votre plan » collant avec « Emporter mon plan ».
3. **Solutions** (`#solutions`) : quatre `SolutionCard` [DÉMO], huit besoins « Et si votre besoin est ailleurs ».
4. **Méthode** (`#methode`, fond `bg-sunken`) : six étapes, chacune avec ce que fait l'équipe et ce que reçoit le client.
5. **IA et automatisation** (`#ia`, foyer) : trois scénarios (commande, question, rendez-vous) en trois temps (message reçu, compris, fait), trois capacités.
6. **Prototypes de l'atelier** (`#prototypes`), **conclusion** (`#conclusion`, foyer) et **pied de page**.

Le contenu reste lisible sans JavaScript. Tout exemple porte `Tag kind="demo"`.

## 3. Établi interactif

- Le métier et les outils choisis remplissent l'écran gauche du téléphone (titre, articles, action) et l'écran droit (« Votre plan »). Le téléphone se déplie avec le nombre d'outils (0 à 3).
- Le plan est gardé dans `localStorage` (clé `cs-plan`) pour être joint à la réservation au lot 3.
- Ordinateur seulement (`hover: hover`, animations autorisées) : curseur braise qui grossit sur les cartes avec « Ajouter » ou « Retirer », puce qui vole de la carte au dock, légère inclinaison des cartes.
- Sélection jamais signalée par la couleur seule : coche et « Ajouté : … » sur `ToolCard`, `aria-pressed`, annonce du dock en `aria-live`.

## 4. Mouvement

- GSAP + ScrollTrigger pour l'apparition des chapitres et le foyer qui suit le défilement ; Lenis pour le défilement doux. Chargés après le premier affichage.
- Titre d'ouverture « forgé » mot par mot (CSS).
- `prefers-reduced-motion` : aucun déplacement, aucune rotation animée, pas de Lenis ; fondus de 120 ms au plus.

## 5. Ouverture 3D

- React Three Fiber : téléphone pliable (deux écrans dont l'image est dessinée depuis l'état de l'établi) et formes liquides en `gradient-ember`, géométrie générée dans le code (aucun modèle à télécharger).
- Chargée à la demande après le premier affichage ; rendu suspendu quand l'ouverture n'est pas à l'écran ; poids total sous 1,5 Mo.
- Version légère (téléphone et formes en CSS) sans WebGL, sur appareil modeste (`hardwareConcurrency` ≤ 2, `deviceMemory` ≤ 2), en mode économie de données ou avec la réduction des animations. Bouton « Version légère » / « Version 3D » ; `#version-legere` dans l'URL force la version légère.
- L'emplacement du téléphone est réservé dès le premier affichage (pas de décalage de mise en page).

## 6. Pages annexes et référencement

- `/solutions/restauration`, `/solutions/evenementiel`, `/solutions/commerce`, `/solutions/services` : une page par solution métier (titre, bénéfice, outils, étapes, appel à l'échange).
- `/reserver` : annonce de la réservation en ligne, moyens de contact disponibles.
- `/mentions-legales`, `/confidentialite`.
- Métadonnées par page, Open Graph, données structurées `Organization` et `Service`, `sitemap.xml`, `robots.txt`.

## 7. Variables d'environnement du site

`NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_WHATSAPP`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_CITY`, `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_LEGAL_ADDRESS`, `NEXT_PUBLIC_LEGAL_ID`, `NEXT_PUBLIC_PUBLISHER`, `NEXT_PUBLIC_HOST_NAME` : vides avec `# À fournir` dans `.env.example`.

## 8. Tests

- Playwright : bascule Jour/Nuit, établi (métier, ajout et retrait d'outils, plan retenu après rechargement), version légère forcée, réduction des animations, navigation clavier.
- axe (`@axe-core/playwright`) sur chaque page, dans les deux modes : aucune violation.
- Lighthouse en CI étendu aux pages annexes.

## Critères de validation

- [ ] Les six chapitres et le pied de page reprennent les maquettes, dans les deux modes, sur bureau et mobile (390 px). Textes repris ; rendu à comparer par Dev dans Claude Design, les maquettes ne s'affichant pas hors de l'outil.
- [x] L'établi remplit le téléphone et le dock ; le plan est retenu après rechargement.
- [x] La 3D se charge après le premier affichage ; la version légère s'affiche dans chacun des cas prévus et sur demande.
- [x] Réduction des animations : aucun déplacement.
- [x] Mobile (Lighthouse en CI) : LCP < 2,5 s, CLS < 0,1, JavaScript initial < 170 Ko compressés, accessibilité ≥ 95.
- [x] axe : aucune violation sur les pages, dans les deux modes.
- [x] Aucun contenu inventé : exemples marqués [DÉMO], coordonnées absentes tant qu'elles ne sont pas fournies.
- [x] `make test`, `make lint` et la CI passent.

Hors périmètre : réservation et comptes (lot 3), tableau de bord (lot 4), assistant IA (lot 5), mesure d'audience Umami (branchée avec le domaine).
