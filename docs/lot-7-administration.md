# Lot 7 : contenus et réglages administrables, préparation du serveur partagé

Objectif : l'équipe modifie toutes les informations et tous les textes du site depuis l'admin, sans développeur ni redéploiement, et la plateforme s'installe sur le serveur de cyrsoftlab.com sans gêner les services qui y tournent déjà.

Branche : `lot-7/administration`, partie de `main` (lots 1 à 6 fusionnés).

## Décisions prises avec Dev (16 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Boutique, livraison, paiement, facturation | Hors périmètre : le site ne vend rien en ligne. Une page « Conditions générales » administrable est ajoutée. |
| Serveur | `cyrsoftlab.com` pointe vers 189.105.37.90, où nginx sert déjà d'autres services. Ils doivent être préservés : inspection en lecture seule avant toute modification (`infra/inspecter-serveur.sh`). |

## Constat de l'audit (16 décembre)

- Identité, coordonnées et informations légales : lues dans des variables `NEXT_PUBLIC_*` figées au build de l'image. Un changement demande un redéploiement.
- Textes de l'accueil, des pages solutions, de la réservation et des pages légales : écrits dans le code (`apps/web/lib/content/*.ts` et les composants).
- Logo, favicon, image de partage, réseaux sociaux, réglages SEO : absents.
- Déjà administrables : horaires, formats et règles de réservation, connaissances de l'assistant, prospects, rendez-vous.
- Côté API : adresse d'alerte de l'équipe, budget de l'assistant et numéro WhatsApp lus dans l'environnement.

## Choix

- **Deux familles dans l'admin**, rubrique « Site » réservée à l'administrateur :
  - Réglages en fiches uniques, par catégorie : identité et images, coordonnées et réseaux, informations légales, référencement, notifications et assistant.
  - Textes du site : chaque texte visible des pages publiques est une ligne, rangée par page et par section, avec le texte d'origine en regard, une longueur maximale et un bouton pour revenir à l'original. La mise en page ne change pas : on modifie les textes, pas la structure.
- **Source des textes par défaut** : les fichiers de contenu du site. Un script les exporte vers l'API (fichier JSON versionné) ; un test de la CI vérifie que l'export est à jour. L'admin crée les lignes manquantes sans toucher aux textes déjà modifiés.
- **Mise à jour sans redéploiement** : le site lit les réglages et les textes par `GET /api/site`, en cache. Un enregistrement dans l'admin demande au site de rafraîchir ce cache (appel interne protégé par un secret) ; à défaut, le cache se renouvelle toutes les 5 minutes. Si l'API ne répond pas, le site affiche les textes d'origine.
- **Images** : logo, favicon et image de partage, téléversés dans l'admin, contrôlés (type, poids, dimensions) et servis par Caddy depuis un volume.
- **Secrets** : restent dans le `.env` du serveur (clés d'API, SMTP, base de données, OAuth). L'admin n'affiche que des réglages non secrets.
- **À compléter** : page de l'admin qui liste les champs requis pour le lancement encore vides ; le tableau de bord en affiche le nombre.

## Préparation du serveur

- Inspection du serveur en lecture seule, puis choix entre deux montages : Caddy sur 80 et 443 si le port est libre, ou nginx en façade (certificats Let's Encrypt de nginx) vers Caddy en HTTP sur `127.0.0.1`.
- Redirection de `www.cyrsoftlab.com` vers `cyrsoftlab.com`.
- Pas de changement de port SSH ni de pare-feu sans accord : `preparer-vps.sh` reste réservé à un serveur neuf.

## Critères de validation

- [x] L'administrateur modifie nom, coordonnées, réseaux, informations légales, SEO, logo et favicon ; le site public change sans redéploiement. Vérifié par `e2e/administration.spec.ts` (enregistrement dans l'admin, tâche Celery, page relue) et à la main sur l'accueil, le pied de page, les mentions légales, la confidentialité et le plan du site.
- [x] Chaque texte des pages publiques se modifie dans l'admin et revient à l'original en un clic ; un texte trop long est refusé (tests pytest de `contenus`).
- [x] Le commercial n'a pas accès à la rubrique « Site » (pytest).
- [x] La page « À compléter » liste ce qui manque avant le lancement (pytest).
- [x] Le site fonctionne avec l'API arrêtée : textes d'origine, pages en 200 (essai local avec une API injoignable ; le build de la CI se fait sans API).
- [x] Inspection du serveur faite le 16 décembre (lecture seule, compte `dev` sans `sudo`) et montage choisi avec Dev : derrière le nginx existant. Production en ligne le 16 décembre (voir `docs/journal.md`).
- [x] Tests (pytest, Playwright, axe) et CI passent : run 49687195267 vert (API, site, Playwright sur six navigateurs dont Firefox, axe, Lighthouse, images Docker, sauvegarde et restauration).

## Écarts et limites

- Après un enregistrement, la page est relue au premier affichage suivant (expiration immédiate du cache). Si la tâche de rafraîchissement échoue, le site se met à jour seul en 5 minutes au plus.
- Les images de l'admin sont servies par Caddy depuis un volume Docker, sauvegardées chaque nuit avec les bases.
- Restent dans le code : la structure des pages (nombre d'éléments), les messages des parcours interactifs (réservation, assistant, espace visiteur), le nom de la marque dans les consignes de l'assistant et les e-mails. Liste complète dans `docs/a-renseigner.md`.
