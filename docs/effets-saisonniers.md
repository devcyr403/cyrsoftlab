# Effets saisonniers

Branche `effets/neige`, partie de `main`. Hors des lots numérotés : demande ponctuelle de Dev, la neige d'ambiance hivernale avec réglages dans l'admin. Rien n'est fusionné dans `main`.

L'effet est livré **désactivé**. Il s'active dans l'admin, sous Réglages, « Effets saisonniers » (réservé à l'administrateur), sans modifier le code ni redéployer.

## Écarts avec la demande

**Référence Hostinger.** La page https://www.hostinger.com/vps-hosting a été ouverte le 16 décembre 2026 avec Chromium (Playwright). Elle ne montre aucune chute de neige : le seul canvas de la page est le globe, plus bas. L'effet a donc été reconstitué d'après les caractéristiques de la demande (flocons fins, trois plans, vent léger, discrétion). La densité, les tailles et les vitesses par défaut sont des choix de ce lot, pas des mesures prises sur Hostinger.

**« Boutique en ligne ».** Ce dépôt est le site vitrine de CyrSoftLab : il n'a ni catalogue, ni panier, ni paiement. L'effet s'applique aux pages publiques du site (accueil, solutions, réservation, espace visiteur, pages légales). Si une boutique existe ailleurs, le moteur est réutilisable mais n'y est pas branché.

**Mouvement réduit.** Avec `prefers-reduced-motion: reduce`, la neige n'est pas affichée du tout (règle du projet : aucun déplacement animé).

## Réglages de l'admin

| Réglage | Effet |
| --- | --- |
| Effet activé | Désactivé par défaut. |
| Intensité | Légère, moyenne ou forte : 40, 80 ou 150 flocons par million de pixels (environ 52, 104 ou 195 flocons sur un écran de 1440 × 900 à densité 100 %). |
| Densité (25 à 200 %) | Multiplie le nombre de flocons de l'intensité. |
| Quantité maximale (20 à 600) | Plafond absolu. |
| Taille minimale et maximale (0,5 à 24 px) | Diamètre des flocons ; le minimum ne peut pas dépasser le maximum. |
| Opacité maximale (5 à 100 %) | Les flocons du fond sont plus transparents que ceux du premier plan. |
| Couleur en mode Nuit et en mode Jour | Format #RRGGBB. Vide : couleur du texte du thème Nuit, gris chaud du thème Jour (un blanc serait invisible sur le fond clair). |
| Vitesse de chute (20 à 300 %) | 100 % : chute lente. |
| Intensité du vent (0 à 100 %) | 0 : chute verticale. Le vent varie par rafales. |
| Appareils | Mobile (moins de 768 px de large), tablette (768 à 1023 px), ordinateur (1024 px et plus). Suit la rotation de l'écran. |
| Pages concernées | Tout le site, ou une adresse par ligne. `/solutions` couvre aussi `/solutions/restauration`. `/` désigne l'accueil seul. |
| Début et fin | Dates en UTC, facultatives. Le navigateur déclenche et arrête l'effet à l'heure, sans recharger la page. |

Le bouton « Rétablir les valeurs par défaut » (page de confirmation, puis action tracée dans le journal des actions) remet tous les réglages d'origine et désactive l'effet. L'aperçu en direct, au-dessus du formulaire, applique les réglages non enregistrés ; il propose les modes Jour et Nuit et trois tailles d'écran. Il ignore l'activation, la période, les appareils et les pages.

## Fonctionnement

Le modèle `SeasonalEffect` (`apps/api/effets`) a une ligne par type d'effet, créée par migration. `GET /api/effets/saisonniers` renvoie les effets activés et non terminés. La réponse est gardée 60 secondes dans Redis et vidée à chaque enregistrement dans l'admin : une modification est visible au chargement de page suivant, sans attente.

Côté site, le gabarit racine lit cette liste à chaque page, dans un bloc Suspense : la page part sans attendre l'API. API injoignable : aucun effet. Le navigateur ne reçoit le code du moteur (`lib/effets/neige.ts`, chargé à la demande) que si l'effet est actif sur cette page, cet appareil et à cette date. Effet désactivé : aucun canvas, aucun fichier d'effet, aucune requête supplémentaire du navigateur.

Les valeurs reçues sont bornées côté site (`lib/effets/config.ts`) avant usage, comme à l'enregistrement dans l'admin.

## Ajouter un effet (confettis, feuilles, pétales)

1. Déclarer le type dans `apps/api/effets/registry.py` (libellé, valeurs par défaut propres à l'effet).
2. Écrire `apps/web/lib/effets/<code>.ts` (export par défaut d'une `EffetFabrique`, voir `types.ts`) et l'inscrire dans `registre.ts`.
3. Créer une migration qui ajoute la ligne (modèle : `effets/migrations/0002_neige.py`).

Le moteur commun (`moteur.ts`) gère la boucle `requestAnimationFrame`, la pause onglet caché, le redimensionnement, le changement de thème et l'adaptation de la quantité. Admin, API, aperçu et réinitialisation n'ont pas à changer.

## Performance et accessibilité

Mesures du 16 décembre 2026, build de production, Chromium headless sur un Mac de développement, page `/confidentialite`, médiane de 3 passages. « Avant » est `main` ; JS = taille décodée des fichiers `.js` chargés.

| Cas | JS | FCP | CPU du fil principal au repos |
| --- | --- | --- | --- |
| Ordinateur, avant | 542 Ko | 52 ms | 0,7 % |
| Ordinateur, effet désactivé | 546 Ko | 56 ms | 1,0 % |
| Ordinateur, neige activée | 549 Ko (+1 fichier) | 64 ms | 4,9 % (dont script 0,7 %) |
| Pixel 7, processeur ralenti 4×, avant | 505 Ko | 112 ms | 1,4 % |
| Pixel 7, ralenti 4×, effet désactivé | 510 Ko | 112 ms | 1,0 % |
| Pixel 7, ralenti 4×, neige activée | 512 Ko | 132 ms | 9,1 % (dont script 0,8 %) |

Dans les six cas, l'intervalle moyen entre deux images reste à 16,7 ms et aucune image ne dépasse 33 ms. Trois passages ne donnent pas de marge d'erreur : les écarts de FCP de quelques millisecondes sont dans le bruit. Le Lighthouse CI du dépôt n'a pas été relancé avec l'effet actif.

Sous un ralentissement de 25×, le nombre de pixels allumés passe de 4053 à environ 2500 en neuf secondes, puis se stabilise : la quantité de flocons baisse d'elle-même quand le coût d'une image dépasse 3,5 ms ou que l'intervalle dépasse 40 ms, et remonte lentement quand l'appareil se calme. Les appareils à 4 cœurs ou moins, ou à 4 Go de mémoire ou moins, démarrent à 70 % de la quantité.

Le canvas est fixe, plein écran, `pointer-events: none`, `aria-hidden`, au-dessus du contenu (z-index 35) et sous le bouton de l'assistant (40). Il est mis en pause quand l'onglet est caché.

Le panier et le paiement n'existent pas sur ce site : aucun test ne les concerne.

## Sécurité du déploiement

L'aperçu est la page `/apercu-effets`, affichée dans un cadre de l'admin. Le Caddyfile interdit déjà tout encadrement (`X-Frame-Options: DENY`, `frame-ancestors 'none'`). Il l'autorise désormais pour cette seule adresse, depuis la même origine (`SAMEORIGIN`, `frame-ancestors 'self'`). Vérifié avec `caddy validate` et un essai réel : `/apercu-effets` répond `SAMEORIGIN`, les autres chemins `DENY`. La page n'est ni indexée (`noindex`, `robots.txt`) ni comptée dans les statistiques, et n'affiche pas l'assistant.

L'aperçu n'accepte les réglages que de la fenêtre qui le contient (`event.source === window.parent`) ; ils sont validés et bornés avant usage.

## Tests

- pytest : 24 tests dans `apps/api/effets/tests` (API, programmation, validation, bornes, réinitialisation, cache, droits de l'administrateur et du commercial, enregistrement depuis l'admin). Suite complète : 192 tests.
- Playwright : `apps/web/e2e/effets.spec.ts`, 6 scénarios (défaut désactivé sans fichier d'effet, aperçu animé et traversé par les clics, bornes, pause onglet caché, mouvement réduit, aperçu sans audience ni assistant). Passent sur Chrome, Pixel 7, Safari, iPhone 15 et iPad ; Firefox ne démarre pas sur ce Mac (voir `docs/journal.md`, lot 6), il reste à vérifier en CI.
- Parcours complet fait à la main, pendant cette session, sur un build de production : activation depuis le formulaire de l'admin, neige visible au chargement suivant, réglages reçus (intensité, densité, couleur), refus d'une taille incohérente et d'une couleur invalide, effet limité à une page, réinitialisation, retour à zéro neige. Même chose par script sur la liste d'appareils (ordinateur, tablette, mobile et redimensionnement), les pages (sous-pages, navigation sans rechargement), la programmation (début et fin en cours de page), le mouvement réduit et le changement de thème : 38 contrôles réussis.
- Non testé : Firefox, un navigateur réel sur téléphone, un déploiement derrière Caddy avec l'admin et le site sur la même origine (seuls les en-têtes ont été vérifiés).
