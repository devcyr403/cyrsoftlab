# Lot 8 : suivi marketing administrable

Objectif : l'administrateur configure les balises de suivi publicitaire et d'audience (Meta, Google Analytics 4, Google Ads, TikTok) depuis l'admin, sans modifier le code ni redéployer, et le site ne les charge qu'avec l'accord du visiteur.

Branche : `lot-8/suivi-marketing`, partie de `main`.

## Décisions prises avec Dev (16 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Consentement | Aucun mécanisme n'existe. Un bandeau minimal est créé dans ce lot (Accepter, Refuser, Personnaliser), avec deux catégories : mesure d'audience et publicité. |
| Intégrations | Meta Pixel, Google Analytics 4, Google Ads (conversion), TikTok Pixel. Rien d'autre : ni Google Tag Manager, ni catalogue produit, ni Merchant Center, ni API de conversion côté serveur. |
| Périmètre de la section | Paramétrage des balises et vérification de leur déclenchement. Pas de tableau de résultats publicitaires. |

## Point de départ

- Le site n'envoie que des statistiques anonymes à sa propre API (`apps/web/lib/track.ts`, `navigator.sendBeacon` vers `/api/statistiques/evenements`), sans cookie ni identifiant. Quatre étapes partent du navigateur : `visite`, `etabli`, `solution`, `reservation_debut`. L'étape `reservation` est enregistrée par l'API, pas par le navigateur.
- Aucune balise tierce n'existe dans le code.
- La page Confidentialité (`apps/web/lib/content/textes.ts`) affirme que le site n'utilise aucun cookie publicitaire ni de mesure d'audience. Ce texte devient faux dès qu'une balise est active : il est réécrit dans ce lot.
- La politique de sécurité du contenu (CSP) du site, dans `infra/Caddyfile`, n'autorise que l'origine du site (`script-src`, `connect-src`, `img-src`). Sans modification, le navigateur bloque toutes les balises en production. Les tests Playwright tournent sans Caddy et ne verraient pas ce blocage.

## Choix

### Stockage

Une fiche unique « Suivi marketing » dans l'application `contenus`, construite comme les autres fiches (`Unique`, enregistrement qui rafraîchit le site, accès réservé à l'administrateur). Elle porte, par intégration, un interrupteur « actif » et les champs utiles, rien de plus :

| Intégration | Champs |
| --- | --- |
| Meta Pixel (Facebook et Instagram) | identifiant du pixel |
| Google Analytics 4 | identifiant de mesure |
| Google Ads | identifiant de conversion, libellé de conversion |
| TikTok Pixel | identifiant du pixel |

Chaque champ a une aide courte qui dit où retrouver la valeur dans le compte (Gestionnaire d'événements pour Meta, Administration > Flux de données pour GA4, Objectifs > Conversions pour Google Ads, Gestionnaire d'événements pour TikTok). Les intitulés exacts des menus sont à contrôler dans chaque interface au moment de l'écriture.

Les identifiants sont validés par un format volontairement large (voir plus bas), parce qu'ils sont insérés dans des adresses de script et dans du JavaScript. Un champ libre permettrait d'injecter du code dans toutes les pages du site.

Les identifiants de balise ne sont pas des secrets : ils sont lisibles dans le HTML de n'importe quel site. Ils passent donc par `GET /api/site`, comme les autres réglages publics.

### Ce que l'API expose

`reglages.public()` ajoute un bloc `suivi` qui ne contient que les intégrations actives et complètes. L'admin refuse d'enregistrer une intégration active dont un champ obligatoire est vide. Par prudence, l'API n'envoie en plus que les intégrations actives et complètes, au cas où une valeur serait écrite hors de l'admin. Pour Google Ads, l'identifiant et le libellé sont tous deux obligatoires.

### Consentement (site)

- Deux catégories : « Mesure d'audience » (GA4) et « Publicité » (Meta, Google Ads, TikTok). Les statistiques anonymes internes ne dépendent pas du consentement, comme aujourd'hui.
- Le choix est gardé dans le navigateur (`localStorage`, clé `cs-consent`) avec les deux réponses, les catégories proposées, la date en UTC et un numéro de version. Si la version du bandeau change, le choix est redemandé. Il l'est aussi quand une catégorie proposée aujourd'hui ne l'était pas au moment du choix (par exemple Google Analytics activé après coup) ; en attendant la réponse, les accords déjà donnés restent valables. Un choix enregistré sans la liste des catégories proposées est traité comme si aucune ne l'avait été.
- Le bandeau ne s'affiche que si au moins une intégration valide est active (sans balise, il n'y a rien à accepter) et tant qu'aucun choix complet n'est enregistré. Il n'a pas de croix de fermeture : fermer sans choisir équivaut à ne rien accepter. « Refuser » et « Accepter » ont le même poids visuel.
- Un bouton « Gérer mes cookies » dans le pied de page rouvre le choix à tout moment.
- Aucune balise n'est chargée, et aucun événement n'est mis en file, avant l'accord de sa catégorie.
- Retrait de l'accord : les envois s'arrêtent aussitôt, les cookies connus des fournisseurs sont supprimés quand le navigateur le permet, puis la page est rechargée pour retirer les scripts de la session. Les noms de cookies à supprimer sont à contrôler dans la documentation de chaque fournisseur.
- Accessibilité : bandeau atteignable au clavier, focus géré, libellés explicites, modes Jour et Nuit, aucun déplacement animé sous `prefers-reduced-motion`. Il ne masque pas le bouton de l'assistant.

### Chargement et événements (site)

Un module `lib/suivi/` charge chaque balise en ajoutant un élément `<script src>` après consentement, puis appelle ses fonctions globales. Il n'écrit aucun script en ligne : les extraits fournis par les fournisseurs seraient bloqués par une CSP sans `'unsafe-inline'`, et le site doit rester compatible avec un durcissement futur.

`track()` et `trackOnce()` restent la seule porte d'entrée des événements du site. Ils continuent d'envoyer le beacon interne, puis transmettent l'étape au module de suivi, qui la traduit pour chaque balise active et autorisée :

| Événement | Meta | GA4 | Google Ads | TikTok |
| --- | --- | --- | --- | --- |
| page affichée (chaque page, y compris par navigation interne) | PageView | page_view | | Pageview |
| `solution` | ViewContent | view_item | | ViewContent |
| `reservation_debut` | InitiateCheckout | begin_checkout | | InitiateCheckout |
| `reservation` | Schedule | generate_lead | conversion (identifiant et libellé) | SubmitForm |

Les noms d'événements sont des propositions de Dev à relire avant l'intégration ; ils sont tous regroupés dans un seul fichier de correspondance, donc faciles à changer.

L'étape `reservation` n'existe pas dans le navigateur. Elle est émise à l'écran de confirmation de la réservation (`BookingFlow.tsx`, après `booking.book`), uniquement vers le module de suivi et pas vers le beacon interne, que l'API refuse déjà pour ce nom. Les demandes de rencontre (`requires_confirmation`) émettent la même étape : le visiteur a terminé le parcours, même si l'équipe doit encore valider. Ce point est à confirmer avec Dev.

Les pages d'aperçu des effets de l'admin ne comptent pas comme des visites, comme pour les statistiques actuelles.

Les pages vues ne passent pas par l'étape `visite`, qui n'est comptée qu'une fois par onglet pour les statistiques internes. Le module de suivi envoie lui-même une page vue à chaque affichage de page : au chargement (quand la catégorie est déjà acceptée, ou à l'instant de l'acceptation) et à chaque changement de route interne du site. La correspondance de l'étape `visite` est donc supprimée de la table ci-dessus ; les étapes `solution` et `reservation_debut` gardent la leur.

### Politique de sécurité du contenu

`infra/Caddyfile`, bloc du site (`handle` final), reçoit la liste des domaines des quatre fournisseurs dans `script-src`, `connect-src` et `img-src`, rien de plus. La liste initiale est établie à partir de la documentation des fournisseurs, puis complétée en navigateur réel en relevant les violations CSP avec chaque balise active. Elle est rédigée dans le fichier avec un commentaire par fournisseur. Les blocs `/admin/`, `/api/` et l'aperçu des effets restent inchangés.

Cette modification demande un rechargement de Caddy en production. Elle n'est pas appliquée sans l'accord de Dev.

### Formats d'identifiants acceptés

| Champ | Format accepté |
| --- | --- |
| Meta, identifiant du pixel | 10 à 20 chiffres |
| GA4, identifiant de mesure | `G-` suivi de 6 à 12 lettres majuscules ou chiffres |
| Google Ads, identifiant de conversion | `AW-` suivi de 6 à 12 chiffres |
| Google Ads, libellé | 6 à 40 caractères parmi lettres, chiffres, `_` et `-` |
| TikTok, identifiant du pixel | 10 à 30 lettres majuscules ou chiffres |

Ces formats sont plus larges que ceux des fournisseurs, qui ne les garantissent pas. Leur seul rôle est d'exclure tout caractère qui permettrait de sortir d'une chaîne ou d'une URL.

## Vérification du déclenchement

Il n'y a pas de page de test dans l'admin. Le déclenchement est prouvé par des tests automatiques, et l'aide de chaque champ cite l'outil du fournisseur pour un contrôle en conditions réelles (Meta Pixel Helper, GA4 DebugView, TikTok Pixel Helper, diagnostic des balises Google).

- Tests pytest (`apps/api/contenus/tests/`) : validation des formats, exposition limitée aux intégrations actives et complètes, avertissement d'une intégration incomplète, accès refusé au commercial, rafraîchissement du site à l'enregistrement, une fiche vide n'expose rien.
- Tests Playwright (`apps/web/e2e/suivi.spec.ts`) : les scripts des fournisseurs sont interceptés et remplacés par de faux scripts qui enregistrent leurs appels. Un enregistrement de la fiche dans l'admin active chaque intégration. La fiche étant lue par toutes les pages, ce fichier tourne seul dans le projet Playwright « suivi », après les autres projets (`playwright test --project=suivi --no-deps` pour le lancer sans eux).
  - Sans choix de consentement, ou après « Refuser » : aucune requête vers un domaine de fournisseur, aucun appel.
  - Après « Accepter » : chaque balise est chargée avec l'identifiant saisi et reçoit les bons événements de la table ci-dessus.
  - Avec « Personnaliser » : mesure d'audience seule charge GA4 et rien d'autre ; publicité seule charge les trois autres.
  - Une intégration désactivée ou incomplète n'est pas chargée, les autres le sont.
  - Le retrait du consentement arrête les envois.
  - Le parcours de réservation émet `reservation` une fois.
- Test de la CSP : un contrôle (pytest ou script de CI) vérifie que chaque domaine de fournisseur du module de suivi figure dans la CSP du `Caddyfile`. Il ne remplace pas l'essai en navigateur réel, qui reste à faire après le déploiement.
- Les tests de bout en bout existants (statistiques, accessibilité axe) passent avec le bandeau affiché. Un test axe couvre le bandeau lui-même, ouvert et fermé.

## Critères de validation

- [x] L'administrateur enregistre, modifie, active et désactive chaque intégration séparément ; le site change sans redéploiement. Vérifié par `test_suivi.py` (admin, signal de rafraîchissement) et `e2e/suivi.spec.ts` (fiche remplie dans l'admin, site relu après la tâche Celery).
- [x] Chaque champ affiche son aide (pytest). Les champs de la fiche sont ceux du tableau de la spec ; aucun test ne vérifie qu'il n'y en a pas d'autres, les `fieldsets` de `admin.py` les listent explicitement.
- [x] Un identifiant mal formé est refusé à l'enregistrement (pytest : modèle et admin, dont chiffres Unicode, saut de ligne final et caractères de sortie de chaîne).
- [x] Sans consentement, aucune balise ne charge, aucun appel ne part (Playwright, sans choix puis après « Tout refuser »).
- [x] Avec consentement, chaque balise se charge avec le bon identifiant et reçoit les événements prévus (Playwright, contre de faux scripts qui laissent lire les files d'attente des balises). Le contrat réel de chaque fournisseur reste à confirmer en production.
- [x] Une intégration désactivée cesse de se déclencher ; les autres continuent (Playwright).
- [x] Le retrait du consentement coupe les envois (Playwright : rechargement, aucune requête de fournisseur). La suppression des cookies n'est vérifiée que par un script jetable, pas par un test.
- [x] La page Confidentialité décrit les balises possibles, leurs catégories et ce qu'elles reçoivent. Texte relu par des agents, pas par un juriste.
- [x] La CSP du `Caddyfile` contient les domaines de la liste interne (`suivi:verifier-csp`, étape de CI). Complétude réelle à relever en navigateur après déploiement.
- [ ] Tests (pytest, Playwright, axe, lint, typecheck, build) et CI passent.
- [ ] Essai en production avec les outils des fournisseurs, après accord de Dev, dont le relevé des violations CSP.

## Écarts et limites prévus

- Les statistiques anonymes internes restent hors consentement : elles ne posent ni cookie ni identifiant. Si Dev préfère les soumettre au bandeau, ce sera une décision séparée.
- Aucun envoi côté serveur (API de conversion de Meta, mesure de GA4) : les conversions bloquées par un bloqueur de publicités ou par Safari ne seront pas comptées.
- Le texte de la page Confidentialité est rédigé par l'équipe technique à partir du comportement réel du site. Il ne remplace pas la relecture d'un juriste.
- Les domaines de la CSP et les noms de cookies des fournisseurs peuvent changer sans préavis ; le test de CI ne le détecte pas.
- Les balises ne sont pas chargées, et n'envoient rien, sur les pages `/rendez-vous/…` (jeton secret dans l'adresse), `/mon-espace`, `/interne` et `/apercu-effets`. Elles lisent elles-mêmes l'adresse de la page : un visiteur qui arrive sur l'une de ces pages par un lien interne alors que des balises sont chargées (par exemple le lien « votre espace » de l'écran « C'est réservé. ») déclenche un rechargement complet de la page, qui s'affiche alors sans balise. Les événements en attente sur une page muette sont abandonnés. Sur les pages publiques, les envois automatiques propres à chaque fournisseur (suivi de l'historique du navigateur, correspondance avancée) ne sont pas désactivés par le site : à vérifier avec les outils des fournisseurs avant l'ouverture.
