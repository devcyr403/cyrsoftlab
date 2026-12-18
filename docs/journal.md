# Journal de bord

## 15 décembre 2026 : lot 1, fondations

Branche `lot-1/fondations`, non fusionnée dans `main` (en attente de validation). Spécification : `docs/lot-1-fondations.md`.

### Ce qui est fait

- **Monorepo** : espace de travail pnpm (`apps/web`, `packages/tokens`), projet uv pour `apps/api` (Python 3.13, `uv.lock`), `.editorconfig`, `.gitignore`, `Makefile`.
- **Tokens** : `packages/tokens` lit `design-system/project/tokens.json` et produit `dist/tokens.css` (Nuit sur `:root` et `[data-theme="nuit"]`, Jour sur `[data-theme="jour"]`, styles de texte avec tailles mobiles) et `dist/tailwind.css` (thème Tailwind 4). La palette par défaut de Tailwind est retirée : seules les couleurs du design system existent. La génération tourne à `pnpm install`, à `pnpm tokens` et en CI. Un test vérifie que les couleurs générées sont identiques à celles de `design-system/project/tokens.css` dans les deux modes.
- **Site** (`apps/web`) : Next.js 16.5, TypeScript strict, ESLint, polices Bricolage Grotesque, Geist et Geist Mono auto-hébergées par `next/font`. Composants `ThemeToggle`, `Button` (pill, ember, glass, ghost) et `Tag` repris du design system. Page d'accueil provisoire : en-tête, titre, foyer `cs-stage`, boutons, encart d'état de l'API.
- **Jour/Nuit** : un script dans le `<head>` pose `data-theme` avant le premier affichage (choix retenu sous la clé `cs-theme`, sinon préférence de l'appareil, sinon Nuit). Le passage d'un mode à l'autre est un fondu sur `duration-base`, immédiat si les animations sont réduites.
- **API** (`apps/api`) : Django 6.1, réglages `base`, `dev`, `prod` et `test` lus depuis l'environnement (django-environ). Modèle `User` à identifiant e-mail. `GET /api/health` renvoie `{"status": "ok", "db": true, "redis": true}` (503 si la base ou Redis manque). Celery et Celery Beat avec une tâche `ping` toutes les 5 minutes. django-anymail et SMTP par variables d'environnement, Mailpit en dev.
- **Connexion** : django-allauth avec code à 6 chiffres, valable 10 minutes, 5 essais, 3 envois par adresse et par heure. Les visiteurs s'inscrivent sans mot de passe. L'équipe se connecte avec mot de passe ; la connexion à `/admin/` passe par allauth, avec ses limites de tentatives et l'étape 2FA (allauth MFA : TOTP et codes de secours).
- **Admin** : thème Unfold, couleurs calculées depuis `tokens.json` (`primary` à partir de `ember`, `base` à partir des fonds Jour et Nuit).
- **Infra** : `infra/docker-compose.dev.yml` (postgres, redis, mailpit, api avec rechargement, worker, beat, web), `infra/docker-compose.prod.yml` (caddy, web en mode autonome, api sous Gunicorn + Uvicorn, worker, beat, postgres, redis, umami), contrôle de santé sur chaque service. `infra/Caddyfile` : site sur `{$DOMAIN}`, `/api/*`, `/admin/*`, `/comptes/*` et `/static/*` vers Django, en-têtes de sécurité (HSTS, CSP, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy), Umami sur `stats.{$DOMAIN}`.
- **CI** : `.github/workflows/ci.yml` (tokens, tests des tokens, lint, types et build du site ; ruff, contrôle des migrations et tests Django avec Postgres et Redis ; construction des deux images de production). `deploy.yml` construit et pousse les images sur GitHub Container Registry puis déploie par SSH ; il s'arrête avec un simple avis tant que `VPS_HOST`, `VPS_USER` ou `VPS_SSH_KEY` manquent. Actions épinglées par SHA, Dependabot mensuel.

### Comment lancer

Prérequis : Docker Desktop, Node 24 avec pnpm 11, uv.

```sh
make install
make dev
```

Site sur http://localhost:3000, API sur http://localhost:8000/api/health, admin sur http://localhost:8000/admin/, e-mails sur http://localhost:8025. `make superuser` crée un compte de l'équipe ; à la première connexion, allauth demande de confirmer l'adresse par un code reçu dans Mailpit.

`make test` lance les tests des tokens et les tests Django (il démarre Postgres et Redis de dev si besoin). `make lint` lance ESLint, la vérification des types et ruff. `make down` arrête la pile.

### Vérifications faites le 15 décembre

| Critère | Résultat |
|---|---|
| `make dev` démarre tout | Les 7 services sont `healthy` ; site, API et admin répondent. |
| Page d'accueil | Titre, foyer, boutons, encart « API : ok » avec base et Redis à « ok ». Contrôlé en capture à 1280 px et 390 px, dans les deux modes. |
| Jour/Nuit sans flash | Mesuré dans Chromium (Playwright) à la première image : thème sombre → Nuit, thème clair → Jour, sans aucune correction après affichage. Choix retenu après rechargement. Aucune erreur dans la console. |
| Couleur changée dans `tokens.json` | `ember` passé à `#00AA55` puis `make tokens` : la flèche du bouton devient verte sur le site. Fichier rétabli ensuite. |
| `make test` | 4 tests des tokens et 14 tests Django passent. |
| `make lint` | Aucune erreur. |
| Connexion par code | Inscription d'un visiteur, code à 6 chiffres reçu dans Mailpit, session ouverte (cookie `HttpOnly`, `SameSite=Lax`). |
| CI | Verte sur la branche (voir l'onglet Actions du dépôt). |
| Secrets | Aucun secret dans le dépôt. Les seules valeurs présentes servent au développement local (mots de passe de la base de dev, clé Django marquée « dev-uniquement »). |

### Choix et écarts à connaître

- En dev, Postgres et Redis sont exposés sur les ports 5433 et 6380, car 5432 et 6379 sont déjà pris sur la machine de développement.
- « Sans préférence d'affichage, le site s'ouvre en Nuit » : les navigateurs actuels annoncent toujours clair ou sombre, donc ce cas ne se présente presque jamais. Le script suit l'annonce du navigateur.
- La CSP du site autorise `'unsafe-inline'` pour les scripts, parce que Next.js injecte des scripts en ligne. Passage à des nonces prévu au lot 6. Sous `/admin/`, la CSP autorise aussi `'unsafe-eval'`, exigé par Alpine.js dans Unfold.
- Django 6.1 signale que les réglages `EMAIL_*` sont dépréciés au profit de `MAILERS` (suppression prévue en 2028). Migration à faire quand django-anymail prendra `MAILERS` en charge.
- Les gabarits d'e-mail d'allauth (texte et mise en forme) seront repris au lot 3.
- Le workflow de déploiement ne gère pas encore le retour automatique à la version précédente ni la pré-production `preprod.` : à ajouter lors du premier déploiement réel.
- `PROMPT.md`, fichier local non versionné, est ajouté au `.gitignore`.

### Ce qui reste à fournir

Toutes ces variables sont vides dans `.env.example` avec la mention `# À fournir`.

- Domaine (`DOMAIN`) et adresse de contact pour les certificats (`ACME_EMAIL`).
- Messagerie Hostinger : `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, adresse d'expéditeur (`DEFAULT_FROM_EMAIL`).
- Google Agenda : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALENDAR_ID` (lot 3).
- Assistant IA : fournisseur, clé et modèle (`LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, lot 5).
- Accès au VPS : secrets GitHub `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (et `VPS_PORT` si SSH n'est pas sur 22).
- À générer sur le serveur : `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, `UMAMI_DB_PASSWORD`, `UMAMI_APP_SECRET`.

### Prochaine étape

Validation du lot 1 par Dev, puis fusion dans `main` (PR #1).

## 15 décembre 2026 (suite) : compléments du lot 1

Trois points de la liste ci-dessus réglés sur la même branche, à la demande de Dev :

- **2FA obligatoire pour l'équipe.** `accounts/middleware.py` renvoie tout membre de l'équipe sans authentificateur TOTP vers `/comptes/2fa/totp/activate/` avant `/admin/`. Avec la 2FA active, la connexion par mot de passe s'arrête à l'étape du code TOTP (testé avec un vrai code). La règle peut être coupée en local (`STAFF_MFA_REQUIRED=false`), jamais en production. Pour le compte de dev créé par `make superuser`, il faut donc activer le TOTP avec une application d'authentification à la première connexion.
- **Lighthouse en CI** (`lighthouserc.json`, job « Lighthouse (mobile) »). Mesure mobile par défaut de Lighthouse (connexion 4G lente simulée), 3 passages. Bloquants : LCP > 2,5 s, CLS > 0,1, JavaScript > 170 Ko compressés, accessibilité < 95. Simples avertissements : performance, bonnes pratiques et SEO sous 90. Mesure locale sur la page provisoire : performance 100, accessibilité 100, bonnes pratiques 96, SEO 100, LCP 0,76 s, CLS 0, JavaScript 141 Ko.
- **Objet des e-mails** préfixé par « [CyrSoftLab] » au lieu du nom d'hôte.

Restent pour plus tard : nonces CSP (lot 6), `MAILERS` (quand django-anymail le prendra en charge), retour automatique et pré-production (premier déploiement réel).

## 15 décembre 2026 (soir) : lot 2, site vitrine

Branche `lot-2/site-vitrine`, partie de `lot-1/fondations`. Spécification : `docs/lot-2-site-vitrine.md`. Rien n'est fusionné dans `main`.

### Ce qui est fait

- **Accueil en sept chapitres** (`apps/web/components/home/`) : ouverture, établi, solutions, méthode, IA et automatisation, prototypes de l'atelier, conclusion, puis le pied de page. Textes repris des maquettes. Tous les exemples portent l'étiquette [Démo].
- **Établi interactif** : choix du métier (restaurant, boutique, événements), trois outils par métier, téléphone qui se déplie avec le nombre d'outils, dock « Votre plan ». Le plan est gardé dans le navigateur (`localStorage`, clé `cs-plan`) pour être repris par la réservation au lot 3. Sur ordinateur : curseur braise avec « Ajouter » ou « Retirer », inclinaison des cartes, puce qui vole jusqu'au dock.
- **Ouverture 3D** (`Scene3D.tsx`, React Three Fiber sans drei) : téléphone pliable dont les deux écrans sont dessinés depuis l'état de l'établi, formes liquides. Couleurs lues dans les tokens au moment du rendu, mise à jour au passage Jour/Nuit. Fichier de 238 Ko compressés, chargé à la demande.
- **Version légère** en CSS, rendue par le serveur dans l'emplacement réservé : elle reste affichée sans WebGL, sur appareil modeste (2 cœurs ou 2 Go de mémoire au plus), en mode économie de données, en mouvement réduit, avec `#version-legere` dans l'adresse, et sur demande (bouton « Version légère » / « Version 3D »).
- **Mouvement** : GSAP, ScrollTrigger et Lenis chargés à la première interaction. Rien de tout cela en mouvement réduit ; le titre forgé et les formes CSS s'arrêtent aussi.
- **Pages annexes** : `/solutions/restauration`, `/solutions/evenementiel`, `/solutions/commerce`, `/solutions/services`, `/reserver`, `/mentions-legales`, `/confidentialite`. Métadonnées et Open Graph par page, données structurées `Organization` et `Service`, `sitemap.xml` et `robots.txt` générés. Une solution inconnue répond 404 (contrôle dans `apps/web/proxy.ts`, voir plus bas). `/solutions` renvoie vers la section de l'accueil.
- **Coordonnées et mentions légales** lues dans les variables `NEXT_PUBLIC_*` (`apps/web/.env.example`). Un champ vide n'est pas affiché. Ces valeurs sont figées au build : `deploy.yml` les passe à l'image depuis les variables du dépôt GitHub.
- **Tests** : 43 tests Playwright (`apps/web/e2e/`, projets ordinateur et mobile) : bascule Jour/Nuit, établi et plan retenu, version légère forcée, mouvement réduit, navigation au clavier, 404, et axe (WCAG 2.2 AA) sur les huit pages dans les deux modes. Nouveau job CI « Site (Playwright et axe) ». Lighthouse mesure maintenant l'accueil, une page solution, `/reserver` et `/confidentialite`.
- Lien d'évitement « Aller au contenu ». Composant d'état de l'API de la page provisoire retiré.

### Comment lancer

```
make dev     # site sur http://localhost:3000
make e2e     # build de production puis tests Playwright et axe
```

Pour voir la version légère sur ordinateur : `http://localhost:3000/#version-legere`.

### Vérifications faites le 15 décembre

| Contrôle | Résultat |
| --- | --- |
| `make e2e` | 43 tests passent (ordinateur et mobile). |
| Lighthouse mobile, 4 pages | Performance 100, accessibilité 100, bonnes pratiques 96, SEO 100. LCP 0,9 s, CLS 0, JavaScript 152 Ko compressés sur l'accueil (plafond 170 Ko). |
| `make test`, `make lint` | Passent (4 tests des tokens, 19 tests Django). |
| Image Docker du site | Construite et lancée : pages en 200, solution inconnue en 404, `robots.txt` et `sitemap.xml` servis. |
| CI | Verte sur `a302be6` (cinq jobs). |
| Navigateur | Accueil vérifié en Jour et Nuit, à 1280 px et 390 px, sans défilement horizontal ; 3D, bascule et version légère vérifiées à la main. |

### Choix et écarts à connaître

- **3D automatique sur ordinateur seulement.** Mesurée sur mobile, la 3D bloquait le fil principal 8 secondes (compilation des shaders sur processeur ralenti). Sur mobile, la version légère s'affiche et la 3D reste disponible par le bouton. Choix validé par Dev le 15 décembre.
- **Titre forgé** : l'animation part d'un mot déjà visible (flou, couleur braise) et non d'une opacité nulle. Avec une opacité nulle, le LCP mobile passait à 3 s.
- **Écrans du téléphone sur mobile** : affichés côte à côte à échelle réduite. Le défilement horizontal prévu au départ créait une zone défilante inaccessible au clavier (violation axe).
- **Dock « Votre plan »** : il n'apparaît que lorsque la zone de travail de l'établi occupe l'écran, sinon il recouvrait le titre du chapitre.
- **404 des solutions** : avec Cache Components, Next.js envoie la page (statut 200) avant que `notFound()` ne s'exécute. Le contrôle des adresses se fait donc dans `proxy.ts`, avant le rendu.
- Le texte « Le téléphone au-dessus se construit avec vous » de la maquette devient « Le téléphone se construit avec vous », le téléphone de l'établi étant à côté des outils.
- Pas d'année dans le pied de page (« © CyrSoftLab ») : une année calculée au rendu empêcherait le prérendu statique.
- « Parler à l'assistant » et « Réserver un échange » mènent à `/reserver`, qui annonce la réservation sans la simuler (décision du 15 décembre).
- La politique de confidentialité est un projet, marqué « à faire valider par un juriste ». Elle ne cite aucun texte de loi.
- Les maquettes `.dc.html` ne s'affichent pas hors de Claude Design. La fidélité visuelle a été contrôlée sur captures du site, pas par comparaison côte à côte : à valider par Dev.

### Ce qui reste à fournir

À renseigner comme variables du dépôt GitHub (Settings, Secrets and variables, Actions, Variables) : `SITE_URL`, `CONTACT_EMAIL`, `CONTACT_WHATSAPP`, `CONTACT_PHONE`, `CONTACT_CITY`, `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_ID`, `PUBLISHER`, `HOST_NAME`. Tant qu'elles sont vides, le site n'affiche ni coordonnées ni mentions légales détaillées.

### Prochaine étape

Validation du lot 2 par Dev. La branche sera rebasée sur `main` après la fusion du lot 1 (PR #1). Lot 3 ensuite : réservation, comptes visiteurs, Google Agenda.

## 15 décembre 2026 (nuit) : lot 3, comptes et réservation

Branche `lot-3/reservation`, partie de `lot-2/site-vitrine`. Spécification : `docs/lot-3-reservation.md`. Rien n'est fusionné dans `main`.

### Ce qui est fait

- **Données** : applications Django `booking` (formats, horaires, exceptions, rendez-vous, blocages, règles de réservation), `leads` (plan de l'établi, prospect), `agenda` (compte Google Agenda) et `notifications` (journal des envois). Les quatre formats et les règles validées par Dev sont créés par migration et modifiables dans l'admin.
- **Chevauchement impossible** : contrainte d'exclusion PostgreSQL (`btree_gist`) sur les rendez-vous actifs d'un même membre de l'équipe. Les écritures passent sous verrou de ce membre ; le blocage de 5 minutes pendant la confirmation est une ligne en base.
- **Connexion par code** : mode API d'allauth (`/api/comptes/browser/v1/…`). `/api/comptes/preparer` crée le compte s'il manque et donne toujours la même réponse ; limite de 20 demandes par heure et par adresse IP. Les comptes jamais validés sont supprimés après 24 heures (tâche Celery Beat horaire).
- **API de réservation** (`/api/reservation/`) : formats, créneaux, blocage, réservation, mes rendez-vous, report, annulation, fichier `.ics`, et les mêmes actions par lien signé (sans connexion).
- **Google Agenda et Meet** : connexion du compte depuis l'admin (« Connecter Google Agenda », OAuth hors connexion, jeton chiffré avec `GOOGLE_TOKEN_KEY`). Lecture des plages occupées, création, déplacement et suppression des événements, lien Meet pour la visioconférence. Sans identifiants, la réservation fonctionne sans agenda ni Meet, et l'alerte à l'équipe le signale.
- **E-mails** (Celery, cinq nouvelles tentatives, chaque envoi dans le journal des envois) : confirmation ou demande de rencontre, modification, annulation, avec invitation `.ics` et lien « Modifier ou annuler » ; alerte à l'équipe ; code de connexion aux couleurs du site.
- **Admin** : formats, horaires, exceptions, règles ; rendez-vous avec actions « Confirmer » (rencontres), « Annuler », « Honoré », « Absent » ; journal des envois avec « Renvoyer ». Commande `horaires_par_defaut <email>` pour créer les horaires d'un membre de l'équipe.
- **Site** : `/reserver` reprend la maquette en six étapes (e-mail, code, projet prérempli avec le plan de l'établi, format, créneau, confirmation), heures dans le fuseau du visiteur. `/mon-espace` (rendez-vous à venir et passés, modifier, annuler, se déconnecter) et `/rendez-vous/[jeton]` (lien des e-mails). Nouveaux composants Field, OtpInput et SlotPicker repris du design system.
- **Tests** : 51 nouveaux tests pytest (70 en tout) : créneaux, délais, Google simulé et en panne, chevauchement refusé par la base, deux réservations simultanées, blocage, limite de 12 heures, liens signés, e-mails et `.ics`, purge, API. Playwright : parcours complet en Jour et Nuit sur ordinateur et mobile (code lu dans Mailpit, report par le lien de l'e-mail, annulation dans l'espace), axe à chaque étape.

### Comment lancer

```
make dev                                                          # site, API, worker, Mailpit
docker compose -f infra/docker-compose.dev.yml exec api python manage.py horaires_par_defaut equipe@exemple.tg
```

Puis `http://localhost:3000/reserver`. Les e-mails arrivent dans Mailpit (`http://localhost:8025`). L'adresse passée à `horaires_par_defaut` doit être celle d'un membre de l'équipe (`is_staff`).

`make e2e` lance les tests Playwright ; le test de réservation demande la pile de dev. Après plusieurs lancements dans l'heure, la limite de 20 codes par adresse IP bloque : vider Redis avec `docker compose -f infra/docker-compose.dev.yml exec redis redis-cli FLUSHDB`.

### Vérifications faites le 15 décembre

| Contrôle | Résultat |
| --- | --- |
| `make test`, `make lint` | Passent (70 tests Django). |
| `make e2e` | 53 tests passent, 1 ignoré (clavier, sur ordinateur seulement), sur quatre passages successifs. |
| Lighthouse mobile, 4 pages | `/reserver` : LCP 0,9 s, CLS 0, performance 100, accessibilité 100. Mesuré sans API, comme en CI. |
| Parcours à la main | Réservation complète dans la pile de dev ; e-mail de confirmation avec `.ics` et alerte à l'équipe reçus dans Mailpit. |
| CI | Verte sur `61f4a3d` (cinq jobs, dont Playwright contre l'API, PostgreSQL, Redis et Mailpit). |

### Choix et écarts à connaître

Écarts validés par Dev le 15 décembre.

- **Champ « Pour quand ? »** de la maquette : ajouté à la fin du texte du projet (« Pour quand : … »), sans colonne dédiée.
- **Confirmation** : la phrase « Vous recevrez un rappel avant le rendez-vous » est retirée tant que les rappels n'existent pas (lot 5). Pour une rencontre, l'écran dit « Demande envoyée. ».
- **« Recevoir le code par WhatsApp »** masqué (pas de compte Meta vérifié).
- **Modifier, annuler** : sur l'écran de confirmation, ces boutons ouvrent le choix d'un créneau ou le motif directement dans la carte du rendez-vous.
- **Site et API sur la même origine** : Caddy envoie `/api`, `/comptes` et `/agenda` à Django en production ; Next.js relaie `/api` et `/comptes` en développement et en test. Session par cookie `HttpOnly`, CSRF.
- `/api/comptes/preparer` n'exige pas de jeton CSRF (appel anonyme, limité par adresse IP) ; toutes les actions sur un rendez-vous l'exigent.
- `/mon-espace` n'est pas mesurée par Lighthouse : page privée, non indexée, dont le contenu dépend de la session. Elle est contrôlée par axe dans les tests Playwright.
- Les e-mails donnent l'heure dans le fuseau de l'équipe (Lomé), le site dans celui du visiteur.

### Ce qui reste à fournir

- **Google** : identifiants OAuth « Application Web » (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), application publiée en production dans la console Google Cloud, adresse de retour `https://<domaine>/agenda/google/retour`, et le compte Gmail à connecter. Générer `GOOGLE_TOKEN_KEY` (commande dans `.env.example`).
- **SMTP Hostinger** : `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `DEFAULT_FROM_EMAIL`.
- `TEAM_ALERT_EMAIL` si les alertes doivent partir ailleurs que chez la personne qui reçoit le rendez-vous.

### Prochaine étape

Validation du lot 3 par Dev, avec un essai réel de Google Agenda et de l'envoi SMTP dès que les accès sont fournis. La branche sera rebasée sur `main` après la fusion des lots 1 et 2.

## 15 décembre 2026 (soir) : lot 4, tableau de bord

Branche `lot-4/tableau-de-bord`, partie de `lot-3/reservation`. Spécification : `docs/lot-4-tableau-de-bord.md`. Rien n'est fusionné dans `main`.

### Ce qui est fait

- **Vue d'ensemble** (`/admin/`) d'après la maquette : quatre indicateurs (Visites · 7 j, prospects ouverts, rendez-vous de la semaine, conversion visite → rendez-vous), semaine en cours avec le prochain rendez-vous en évidence, prospects à traiter, prospects récents, parcours de conversion et solutions les plus consultées. Les styles viennent des tokens (`/admin/forge.css`, généré depuis `tokens.json`, et `tableau.css`) ; Jour et Nuit suivent le mode d'Unfold.
- **Rendez-vous** : vue Semaine (navigation d'une semaine à l'autre, filtre par membre quand l'équipe en compte plusieurs), liste complète, fiche avec Confirmer, Reporter, Annuler, Honoré, Absent. Chaque action passe par une page de confirmation et un formulaire POST. Le report par l'équipe ignore la limite de 12 heures du visiteur mais garde les créneaux libres et prévient le visiteur par e-mail.
- **Nouveau rendez-vous par l'équipe** : choix du format, puis adresse du prospect et créneau libre. Le compte est créé s'il manque ; la réservation passe par le même service que le site (mêmes règles, même e-mail, même `.ics`).
- **Prospects** : statuts Nouveau, À rappeler, RDV fixé, Devis envoyé, Client, Perdu (les anciens statuts du lot 3 sont convertis par migration) ; prochaine action datée ; notes internes ; historique des contacts. Les boutons E-mail, WhatsApp (`wa.me`) et Appeler inscrivent le contact dans l'historique avant d'ouvrir l'application. Un changement de statut et une réservation y sont aussi inscrits.
- **Statistiques** (`/admin/analytics/event/`) sur 7, 30 ou 90 jours : parcours, solutions consultées, pages d'arrivée, rendez-vous par format. Le site envoie quatre étapes par `navigator.sendBeacon` vers `/api/statistiques/evenements` : visite (une par onglet), premier usage de l'établi, solution consultée, demande du code de réservation. La réservation elle-même est inscrite par l'API. Ni cookie, ni adresse IP gardée, ni identifiant ; limite de 300 envois par heure et par adresse.
- **Rôles** : groupes Administrateur (tout) et Commercial (rendez-vous, horaires, congés, prospects, notes, statistiques), créés par migration et remis à jour par `python manage.py roles_equipe`. Le menu Réglages (formats, règles de réservation, Google Agenda, journal des envois, équipe, groupes) n'apparaît qu'à l'administrateur ; les adresses directes répondent 403 au commercial. Pas de section Conversations avant le lot 5.
- **Démo** : `python manage.py donnees_demo [--membre <email>]` crée six prospects, cinq rendez-vous de la semaine et une semaine d'événements, tous marqués [DÉMO], sans envoyer d'e-mail. `--supprimer` retire les comptes `demo-…@exemple.tg` et ce qui leur est lié. La vue d'ensemble affiche « [Données de démo] » tant qu'il en reste.
- **Tests** : 54 nouveaux tests pytest (124 en tout) : rôles et accès, menu, vue d'ensemble, réservation et report par l'équipe, confirmation obligatoire et CSRF des actions, statistiques, historique des contacts, commande de démo, migration des statuts, calculs du tableau, API des événements. Playwright : envoi des quatre étapes, sur ordinateur et mobile.

### Comment lancer

```
make dev
docker compose -f infra/docker-compose.dev.yml exec api python manage.py donnees_demo --membre equipe@exemple.tg
```

Puis `http://localhost:8000/admin/` avec un compte de l'équipe (mot de passe et 2FA). Pour donner un rôle : admin, Équipe et comptes, champ Groupes. Retirer la démo : `… python manage.py donnees_demo --supprimer`.

### Vérifications faites le 15 décembre

| Contrôle | Résultat |
| --- | --- |
| pytest, ruff | 124 tests passent ; lint propre ; aucune migration manquante. |
| Lint, typecheck, build du site | Passent. |
| Playwright | 59 tests passent, 1 ignoré (clavier, ordinateur seulement). |
| Lighthouse, 4 pages, sans API | Toutes les assertions passent : les envois d'étapes sans réponse ne laissent pas d'erreur. |
| axe (WCAG 2.2 AA), Jour et Nuit | Aucune violation sur la vue d'ensemble, la semaine, le nouveau rendez-vous (choix du format et formulaire), les statistiques et la fiche prospect. |
| Essai à la main | Données de démo chargées dans la pile de dev ; écrans vus en administrateur et en commercial. |
| CI | Verte sur `lot-4/tableau-de-bord` (run 49643744846, cinq jobs). |

### Choix et écarts à connaître

Écarts validés par Dev le 15 décembre.

- Les rendez-vous annulés ne figurent pas dans la vue Semaine ; ils restent dans la liste des rendez-vous.
- Contraste du thème Unfold relevé en Jour pour tout l'admin (texte discret, lien actif du menu). Sur les listes standard d'Unfold (prospects, rendez-vous), axe signale encore des cibles de moins de 24 px (tri, recherche, filtres par date) : composants d'Unfold, laissés en l'état.
- Le lien de contact d'un prospect (E-mail, WhatsApp, Appeler) est un simple lien qui inscrit l'historique puis redirige. Un site tiers pourrait faire ajouter une ligne d'historique à un membre connecté ; rien d'autre ne change.
- Une visite est comptée par onglet : un visiteur qui revient le lendemain compte deux fois.
- Les demandes d'accès et de suppression des données sont reportées au lot 6, comme décidé.

### Prochaine étape

Validation du lot 4 par Dev. La branche sera rebasée après la fusion des lots précédents.

## 15 décembre 2026 (nuit) : lot 5, assistant et rappels

Branche `lot-5/assistant`, partie de `lot-4/tableau-de-bord`. Spécification : `docs/lot-5-assistant.md`. Rien n'est fusionné dans `main`.

### Ce qui est fait

- **Panneau de l'assistant** sur toutes les pages du site : bouton « Assistant » en bas à droite (au-dessus de la barre mobile de l'accueil), panneau d'après la maquette, plein écran sur mobile. Son code n'est chargé qu'à la première ouverture. Le bouton « Parler à l'assistant » de la conclusion l'ouvre aussi. Première phrase : « Je suis un assistant automatique. Vous pouvez demander l'équipe à tout moment. » ; le bouton « Parler à l'équipe » reste dans l'en-tête. Point « En ligne » seulement quand le modèle répond. Échap referme le panneau et rend le focus au bouton ; le fil est une zone `role="log"` lue par les lecteurs d'écran.
- **Conversation anonyme** : jeton aléatoire gardé dans l'onglet (`sessionStorage`), sans cookie ; la conversation reprend après un rechargement. API : `/api/assistant/statut`, `/api/assistant/conversations` (ouverture, 10 par heure et par adresse), `/conversations/{jeton}` (reprise) et `/conversations/{jeton}/messages` (30 messages de 500 caractères au plus).
- **Mode IA** : Claude Opus 5.5 par le SDK `anthropic` (2.21), effort `low` (`LLM_EFFORT`). La boucle d'outils tourne dans Django : présenter une solution, lire les créneaux libres, proposer la réservation, passer la main à l'équipe, enregistrer le prospect, proposer des choix. L'enregistrement du prospect est refusé si l'adresse n'apparaît pas dans un message du visiteur. Consignes, fiches de connaissances et outils forment un préfixe mis en cache. Un refus du modèle ou plus de cinq allers-retours d'outils retirent le tour de l'historique et proposent l'équipe.
- **Repli serveur en cas de refus** activé (`fallbacks="default"`, en-tête `server-side-fallback-2026-07-01`) : si le modèle refuse pour une raison de sécurité, Anthropic rejoue la demande sur un autre modèle. Il peut être retiré dans `assistant/llm.py` si Dev le préfère.
- **Mode guidé** sans clé, au-delà du plafond ou en cas de panne : les choix de la maquette (métier, WhatsApp, solution proposée, créneau ou équipe), sans texte libre. Une panne en cours de conversation bascule en mode guidé avec un message d'explication.
- **Coût et plafond** : jetons et dollars enregistrés à chaque appel (table Usage, gardée après la purge des conversations). Prix relevés le 3 novembre 2026, à vérifier sur la page des tarifs d'Anthropic avant de fixer `LLM_BUDGET_MENSUEL`. Plafond atteint : mode guidé et un seul e-mail d'alerte à l'équipe par mois.
- **Résumé pour l'équipe** (une fois par conversation) : à la demande d'un humain, à l'enregistrement du prospect, ou après 30 minutes sans message si le visiteur a échangé au moins deux messages. Il est ajouté en note sur la fiche prospect et envoyé à `TEAM_ALERT_EMAIL`, sinon aux membres actifs de l'équipe. En mode guidé, le résumé est construit à partir des choix.
- **Prospect repris à la réservation** : si le visiteur a un prospect ouvert par l'assistant sans rendez-vous, la réservation s'y rattache (statut RDV fixé, projet ajouté au besoin) au lieu d'en créer un second. La purge des comptes non vérifiés épargne désormais les comptes qui ont un prospect.
- **Admin** : rubrique Conversations (fil, résumé, coût, prospect) pour l'administrateur et le commercial ; Réglages « Connaissances de l'assistant » (six fiches reprises des textes du site, aucun prix ni délai) et « Dépense de l'assistant » pour l'administrateur ; étape « Assistant ouvert » dans le parcours de conversion. Conversations supprimées après 12 mois.
- **Rappels** par e-mail : la veille (24 h) et une heure avant, délais réglables dans les règles de réservation (0 désactive). Tâche Celery Beat toutes les 5 minutes. Un rappel par délai et par version du rendez-vous : un report en relance un. Pas de rappel veille pour un rendez-vous pris moins de 24 h avant, ni pour une rencontre pas encore confirmée ; quand les deux rappels sont dus ensemble, seul le plus proche part. La phrase « Vous recevrez un rappel avant le rendez-vous » revient sur l'écran de confirmation.
- **Commande** `python manage.py scenarios_assistant [--seul N]` : dix conversations types jouées contre le vrai modèle (prix, délai, humain, créneaux, prospect avec et sans e-mail, détournement, hors sujet, « êtes-vous un robot »), avec un contrôle simple de chaque réponse et le coût total. Rien n'est gardé en base. Pas encore lancée : voir plus bas.
- **Tests** : 31 nouveaux tests pytest (155 en tout) avec un client du modèle simulé : boucle d'outils, historique rejoué, refus, limite d'allers-retours, panne, plafond et alerte, garde sur l'e-mail du prospect, résumé, mode guidé complet par l'API, limites, purge, rappels à heure fixe, reprise du prospect, rôles. Playwright : parcours guidé, axe, reprise, Échap et focus, en Jour et Nuit, ordinateur et mobile ; bouton de la conclusion.

### Comment lancer

```
make dev
docker compose -f infra/docker-compose.dev.yml build api worker beat   # nouvelle dépendance anthropic
```

Sans `LLM_API_KEY`, l'assistant tourne en mode guidé. Pour le mode IA en local, renseigner `LLM_API_KEY` dans `.env` puis relancer `api` et `worker`. Scénarios contre le vrai modèle : `docker compose -f infra/docker-compose.dev.yml exec api python manage.py scenarios_assistant`.

### Vérifications faites le 15 décembre

| Contrôle | Résultat |
| --- | --- |
| pytest, ruff | 155 tests passent ; lint propre ; aucune migration manquante. |
| Lint, typecheck, build du site | Passent. |
| Playwright | 65 tests passent, 1 ignoré (clavier, ordinateur seulement). |
| axe (WCAG 2.2 AA), Jour et Nuit | Aucune violation sur le panneau ouvert avec une recommandation affichée, ni sur les pages du site avec le bouton d'ouverture. |
| Rappels dans Mailpit | Pile de dev, heure simulée : rappel « une heure avant » reçu, pas de doublon au passage suivant, pas de rappel veille pour un rendez-vous pris le jour même ; rappel veille reçu pour un rendez-vous pris trois jours avant. |
| Mode guidé à la main | Parcours complet dans le navigateur, résumé reçu dans Mailpit, conversation lue dans l'admin en commercial. |
| Scénarios avec le vrai modèle | Non lancés : ils demandent une clé et coûtent des jetons. |
| CI | Verte sur `lot-5/assistant` (run 49654208443, cinq jobs). |

### Choix et écarts à connaître

Écarts validés par Dev le 15 décembre.

- Un test du lot 3 (report puis annulation par lien signé) échouait le soir après 21 h : le créneau de report choisi tombait trop près pour permettre l'annulation. Le test prend désormais le créneau le plus lointain. Même cause en CI pour le parcours de réservation Playwright (pas de bouton « Modifier » à moins de 12 h) : le test n'utilise plus le premier jour proposé.
- Le rappel veille est décidé à partir de la date de création du rendez-vous. Un rendez-vous reporté à moins de 24 h reçoit donc aussi le rappel veille, juste après l'e-mail de report.
- En mode IA, les choix proposés par l'assistant partent comme un message écrit du visiteur ; en mode guidé, il n'y a pas de champ de saisie.
- La limite de 10 conversations par heure vaut par adresse IP : plusieurs personnes derrière la même connexion la partagent.

### Ce qui reste à fournir

- `LLM_API_KEY` (clé de l'API Anthropic) et `LLM_BUDGET_MENSUEL` (en dollars).
- `CONTACT_WHATSAPP` pour le bouton WhatsApp de la carte « équipe » de l'assistant.
- L'accord de Dev pour lancer les dix scénarios contre le vrai modèle (premier critère du lot).

### Prochaine étape

Clé et plafond fournis, puis scénarios lancés et relus avec Dev. Validation du lot 5 ensuite.

## 15 décembre 2026 (nuit) : lot 6, tests, sécurité et lancement

Branche `lot-6/lancement`, partie de `lot-5/assistant`. Spécification : `docs/lot-6-lancement.md`. Liste de contrôle de mise en ligne : `docs/lancement.md`. Rien n'est fusionné dans `main`.

### Ce qui est fait

- **Données du visiteur** : dans `/mon-espace`, section « Vos données » avec le téléchargement d'un fichier JSON (compte, rendez-vous, demandes, conversations avec l'assistant) et la demande de suppression du compte. Une seule demande en attente par compte ; l'équipe ne peut pas se supprimer par le site.
- **Traitement des suppressions** par l'administrateur (Réglages, « Demandes de suppression ») : page de confirmation, puis suppression en tâche de fond. Les rendez-vous à venir sont annulés dans Google Agenda et l'équipe est prévenue ; compte, prospects, rendez-vous, notes et conversations liées disparaissent ; l'adresse est remplacée par « [adresse supprimée] » dans les journaux d'envoi. Le visiteur reçoit un dernier e-mail « Votre compte est supprimé ». La demande reste, avec une adresse masquée.
- **Purge** chaque nuit des prospects sans suite depuis 24 mois (hors clients et prospects avec un rendez-vous récent).
- **Journal des actions** de l'équipe dans l'admin (Réglages, administrateur seulement), en lecture seule : modifications, actions sur les rendez-vous, créations par l'équipe, suppressions de comptes.
- **Politique de confidentialité** réécrite : données gardées, finalités, prestataires (Hostinger, Google, Anthropic, stockage des sauvegardes), durées et droits. Toujours à faire relire par un juriste.
- **Suivi des erreurs** : SDK Sentry côté API, envoyé à GlitchTip quand `SENTRY_DSN` est renseigné, sans compte, corps de requête, cookies ni messages à l'assistant. Les erreurs du navigateur et du serveur Next.js passent par `POST /api/erreurs` (5 par page, 30 par heure et par adresse).
- **Sauvegardes** : image `infra/sauvegarde` (pg_dump, chiffrement age, copie rclone vers S3), chaque nuit à 2 h 30 UTC et avant chaque déploiement ; 30 jours sur S3, 3 jours sur le VPS. `restauration.sh` relit une sauvegarde locale ou S3 dans une base vide.
- **Production** : GlitchTip sur `erreurs.<domaine>` (inscription fermée), Uptime Kuma sur `etat.<domaine>`, journaux des conteneurs limités à 5 fichiers de 10 Mo par service.
- **Pré-production** sur `preprod.<domaine>` : mot de passe, non indexée, base et Redis séparés, e-mails non envoyés. Fermée tant que `PREPROD_PASSWORD_HASH` n'est pas renseigné.
- **Déploiement** : workflow avec cible `prod` (depuis `main` seulement, environnement `production`) ou `preprod`. `infra/deployer.sh` sauvegarde, met à jour, attend les contrôles de santé et remet la version précédente en cas d'échec. `infra/preparer-vps.sh` prépare un VPS neuf (utilisateur `deploy`, SSH par clé sur un port déplacé, pare-feu, Fail2ban, mises à jour de sécurité).
- **Sécurité** : `check --deploy` propre avec les réglages de production ; documentation interactive de l'API fermée hors développement ; audits `pip-audit` et `pnpm audit` en CI ; Dependabot mensuel groupé ; limites par adresse réglables (`ASSISTANT_CONVERSATIONS_PER_HOUR`, `ACCOUNT_PREPARATIONS_PER_HOUR`). Revue de sécurité de la branche : aucune faille exploitable trouvée ; deux corrections (documentation de l'API, effacement d'adresse trop large dans les journaux d'envoi).
- **Tests** : 13 nouveaux tests pytest (168 en tout). Playwright sur six projets : Chrome, Pixel 7, Firefox, Safari, iPhone 15, iPad. Lighthouse sur les huit pages publiques. Job CI qui sauvegarde la base de démo, la restaure dans une base vide, compare les comptes de cinq tables et démarre l'API dessus.

### Comment lancer

```
make dev
make test
cd apps/web && pnpm build && pnpm exec playwright test                 # six projets
pnpm exec playwright install firefox webkit                             # une fois
```

Les limites par adresse valent 500 dans la pile de dev pour que les tests de bout en bout passent. Mise en ligne : suivre `docs/lancement.md`.

### Vérifications faites le 15 décembre

| Contrôle | Résultat |
| --- | --- |
| pytest, ruff, migrations | 168 tests passent ; lint propre ; aucune migration manquante. |
| `check --deploy` (production) | Aucun avertissement (W021, préchargement HSTS, mis de côté : voir plus bas). |
| Audits de dépendances | Aucune vulnérabilité connue (Python et JavaScript). |
| Playwright en local | 132 tests passent, 3 ignorés, sur Chrome, Pixel 7, Safari, iPhone et iPad. Firefox ne démarre pas sur le Mac de développement (« Could not find profile folder ») ; il passe en CI. |
| Parcours données personnelles | Téléchargement et demande testés par Playwright ; traitement par l'administrateur et e-mails testés par pytest. Pas refait à la main dans l'admin. |
| Sauvegarde et restauration | Base de dev (85 comptes, 77 rendez-vous) restaurée à l'identique ; même essai en CI. |
| Caddyfile, Compose prod et preprod, workflows | `caddy validate`, `docker compose config` et `actionlint` passent. |
| CI | Verte sur `lot-6/lancement` (run 49665183855, sept jobs). |

### Choix et écarts

Écarts validés par Dev le 15 décembre (CSP gardée avec `'unsafe-inline'`).

- **CSP du site avec `'unsafe-inline'`** pour les scripts. Next.js 16 n'accepte des nonces que si chaque page est rendue à la demande, ce qui supprime le rendu partiel et le préchargement qui tiennent le LCP mobile sous 2,5 s. L'option SRI expérimentale ne couvre pas les scripts en ligne : un essai avec `script-src 'self'` bloquait 25 scripts et le site ne s'animait plus. Le site n'affiche aucun contenu HTML fourni par un visiteur, ce qui limite le risque. Proposition : garder ce réglage et y revenir si Next.js change.
- **Préchargement HSTS** non demandé : HSTS est actif, mais l'inscription sur la liste des navigateurs est difficile à défaire. À faire un mois après la mise en ligne.
- **Notes internes** de l'équipe exclues de l'export du visiteur (supprimées avec le compte). À confirmer avec le juriste.
- **Retour en arrière** : il remet les images précédentes mais ne défait pas une migration. Chaque migration doit rester compatible avec la version d'avant.
- **Journaux** limités en taille (5 × 10 Mo par service) et non en durée : Docker ne sait pas les limiter à 14 jours.
- **Uptime Kuma** : la page de création du compte administrateur reste ouverte à tous jusqu'à sa création. À faire juste après le premier déploiement (étape 10 de `docs/lancement.md`).
- **Prospect de l'assistant** : un visiteur anonyme qui tape l'adresse d'une autre personne peut rattacher sa conversation à cette adresse (sans rien lire de son compte). Point relevé par la revue, laissé tel quel.

### Ce qui reste à fournir

Domaine et zone DNS ; accès root au VPS et secrets SSH pour GitHub ; SMTP Hostinger et adresse d'expéditeur ; identifiants OAuth Google ; `LLM_API_KEY` et budget mensuel ; `CONTACT_WHATSAPP` ; stockage S3 et ses clés ; clé age (générée par Dev, gardée hors ligne) ; informations légales ; accord pour les dix scénarios de l'assistant. Le détail est dans `docs/lancement.md`.

### Prochaine étape

Mise en ligne avec Dev selon `docs/lancement.md`, dernier critère du lot.

## 16 décembre 2026 : lot 7, contenus administrables et serveur partagé

Lots 1 à 6 fusionnés dans `main` avec l'accord de Dev. Branche `lot-7/administration`. Spécification : `docs/lot-7-administration.md`.

### Fait

- Application Django `contenus`, rubrique « Site » de l'admin (administrateur seulement) : identité et images (logo, favicon, image de partage, contrôlés en type, poids et dimensions), coordonnées et réseaux, informations légales, référencement, notifications et plafond de l'assistant, textes du site (239 textes, texte d'origine en regard, longueur maximale, retour à l'original). Page « À compléter » par ordre d'importance.
- `GET /api/site` : réglages publics et textes modifiés. Aucun secret n'y figure.
- Site : tous les textes publics et les réglages viennent de l'API, en cache (étiquette `site`). Un enregistrement dans l'admin lance une tâche Celery qui appelle `/interne/revalider` avec un secret partagé (`REVALIDATION_SECRET`) ; la page est relue au premier affichage suivant. Sans API, le site garde les textes d'origine.
- Pages légales en Markdown saisies dans l'admin ; `/conditions-generales` publiée seulement une fois rédigée. Métadonnées, favicon, image de partage, `robots.txt` (indexation coupée depuis l'admin), plan du site et données structurées suivent les réglages.
- Les textes d'origine restent dans `apps/web/lib/content/` ; `pnpm contenus:export` les écrit dans `apps/api/contenus/textes_par_defaut.json`, que Django synchronise à chaque migration. La CI vérifie que l'export est à jour.
- WhatsApp de l'assistant, adresse des alertes et plafond de l'assistant : l'admin d'abord, l'environnement en secours.
- Infra : volume `media` servi par Caddy sous `/media/`, sauvegardé avec les bases ; `/interne/*` fermé au public ; `www` redirigé vers le domaine ; montage derrière un nginx existant (`docker-compose.nginx.yml`, `infra/nginx/cyrsoftlab.conf`, Caddy en HTTP sur `127.0.0.1:8080`) ; rafraîchissement du site après chaque déploiement ; variables `NEXT_PUBLIC_CONTACT_*` et `LEGAL_*` retirées du build. Script d'inspection en lecture seule `infra/inspecter-serveur.sh`.
- Tests : 10 tests pytest pour `contenus` (178 au total) ; `e2e/administration.spec.ts` (modification dans l'admin visible sur le site).

### Lancer

`make dev` comme avant. Après `pnpm add` côté site, reconstruire l'image web de dev (`docker compose -f infra/docker-compose.dev.yml up -d --build -V web`). Après un changement de texte d'origine dans `apps/web/lib/content/`, lancer `pnpm --filter @cyrsoftlab/web contenus:export`.

### Reste

- Inspection du serveur : mon accès SSH `dev@189.105.37.90` est refusé (clé publique). Dev lance `infra/inspecter-serveur.sh` et partage le résultat sans secret, puis on choisit le montage.
- Informations à fournir : `docs/a-renseigner.md`.
- Pendant la session, la reconstruction de l'image web de dev a échoué sur un téléchargement npm (erreur 23) et Docker a signalé une couche manquante (« rw layer snapshot not found ») : les essais du site ont été faits hors Docker, contre l'API locale.

## 16 décembre 2026 : effets saisonniers (neige)

Branche `effets/neige`, partie de `main`, travaillée dans un worktree séparé (`../cyrsoftlab-effets`) parce qu'une autre session préparait le lot 7 dans le dossier principal. Détail, réglages, mesures et écarts : `docs/effets-saisonniers.md`. Fusionnée dans `main` par la PR #21 (`50afa29`).

### Ce qui est fait

- Application Django `effets` : un enregistrement par type d'effet, neige créée par migration et **désactivée**. Admin (Réglages, Effets saisonniers, administrateur seulement) avec tous les réglages demandés, aperçu en direct, validation, réinitialisation et état dans la liste.
- `GET /api/effets/saisonniers`, gardé 60 secondes dans Redis et vidé à chaque enregistrement.
- Site : moteur canvas commun (`lib/effets/moteur.ts`) et neige sur trois plans (`neige.ts`), chargés à la demande ; page `/apercu-effets` pour l'aperçu de l'admin ; Caddy l'autorise seule à être encadrée par l'admin.
- Respect de `prefers-reduced-motion`, pause onglet caché, adaptation de la quantité à la puissance de l'appareil.
- Tests : 24 pytest (192 au total), 6 scénarios Playwright, parcours de l'admin fait à la main sur un build de production.

### Comment lancer

```
cd apps/api && uv run pytest effets
cd apps/web && pnpm build && pnpm exec playwright test e2e/effets.spec.ts
```

Après fusion : `python manage.py migrate` crée la ligne de la neige. Activer l'effet dans l'admin.

### Écarts et points à savoir

- La page Hostinger de référence ne montre pas de neige le 16 décembre ; l'effet est reconstitué d'après la description de la demande.
- Le dépôt est un site vitrine, sans boutique, panier ni paiement.
- Avec Cache Components, lire les effets à chaque page rend toutes les pages « partiellement prérendues » (un bloc streamé) au lieu de statiques. Les pages restent servies depuis leur coquille ; coût mesuré : voir le document.
- Un `usePathname()` dans `Launcher` ou `Track` fait échouer `next build` (prérendu des routes dynamiques) : la page d'aperçu est reconnue par `window.location`.
- Les fusions avec le lot 7 (autre session) toucheront `base.py`, `roles.py`, `core/api.py` et `navigation.py` : garder les lignes des deux côtés.

### Ce qui reste

Vérifier Firefox en CI, relancer Lighthouse CI avec l'effet actif, activer et programmer la neige dans l'admin de production.

## 16 décembre 2026 (nuit) : première mise en ligne de cyrsoftlab.com

Lot 7 fusionné (#20), puis deux correctifs constatés pendant la mise en ligne (#22 et #23). Le site répond sur `https://cyrsoftlab.com` depuis `main` (`83feb57`).

### Inspection du serveur

Faite en lecture seule avec le compte `dev` (groupe `docker`, `sudo` avec mot de passe), par `infra/inspecter-serveur.sh` et quelques lectures complémentaires. Le résultat brut n'est pas versionné : il cite les domaines d'autres projets.

- Ubuntu 26.04, 2 processeurs, 7,7 Go de mémoire, pas de swap avant l'installation, 76 Go libres.
- nginx tient les ports 80 et 443 pour quatre autres sites, avec certbot ; deux projets Docker et des applications sur des ports locaux. L'un de ces sites utilise un sous-domaine de `cyrsoftlab.com`.
- Docker 29 et Compose 2.40 déjà installés ; port 8080 libre ; réseaux Docker dans 172.16.0.0/12 ; pare-feu `ufw` inactif ; un redémarrage système est en attente (mises à jour), non fait.

Montage retenu : derrière le nginx existant (`docker-compose.nginx.yml`, Caddy sur `127.0.0.1:8080`).

### Correctifs

- #22 : HSTS sans `includeSubDomains`, dans Caddy et Django, à cause du sous-domaine utilisé par un autre projet. `ACME_EMAIL` facultative derrière nginx (Caddy refusait de démarrer avec une adresse vide). `127.0.0.1` ajouté à `DJANGO_ALLOWED_HOSTS` : le contrôle de santé de l'API appelle `http://127.0.0.1:8000`.
- #23 : la commande de l'API dans les fichiers compose était un bloc YAML `>` dont les lignes plus indentées gardaient leur retour à la ligne. gunicorn démarrait sans `--bind` ni `--workers`, sur 127.0.0.1 seulement : contrôle de santé vert, mais 502 sur `/api` et `/admin`, et site retombé sur ses textes d'origine. Bug présent depuis le lot 1, jamais vu faute de démarrage réel de la pile de production. Commande passée en liste avec `exec gunicorn`.

### Déroulé

1. Dépôt cloné dans `~/cyrsoftlab` ; `.env` créé sur le serveur (droits 600), secrets générés sur place et jamais affichés. `SITE_SCHEME=http`, `PROXIES_DE_CONFIANCE=172.16.0.0/12`, `API_WORKERS=2`. En attendant le SMTP, `EMAIL_BACKEND` écrit les e-mails dans les journaux.
2. Clé age des sauvegardes générée sur le Mac de Dev (format post-quantique d'age 1.4, chiffrement dans l'image du serveur et déchiffrement local essayés) ; seule la clé publique est sur le serveur.
3. Images construites sur le serveur (`nice`, une par une), images tierces téléchargées, migrations de GlitchTip, puis `up --wait` : douze services démarrés.
4. Dev a lancé `~/cyrsoftlab-mise-en-ligne.sh` avec `sudo` : site nginx `infra/nginx/cyrsoftlab.conf`, certificat certbot pour `cyrsoftlab.com` et `www` (jusqu'au 16 mars 2027, renouvellement automatique), swap de 4 Go. Dev a créé son compte administrateur.

Vérifié depuis l'extérieur : pages publiques, `/api/health`, `robots.txt` et `sitemap.xml` en 200 ; `http://` et `www` redirigés vers `https://cyrsoftlab.com` ; `/interne/` en 404 ; en-têtes de sécurité présents, HSTS sans sous-domaines ; les autres sites du serveur répondent comme avant. Mémoire disponible après installation : 3,5 Go, swap presque inutilisé.

### Écarts

- Pas de déploiement automatique : l'ajout d'une clé de déploiement GitHub sur le serveur et des secrets `VPS_*` a été refusé par le contrôle des permissions de la session. Les mises à jour se font par SSH : `git pull` dans `~/cyrsoftlab`, puis `build` et `up -d --wait` avec `-f docker-compose.nginx.yml`. `deployer.sh` suppose des images sur GHCR et ne s'applique pas tel quel.
- Les images sont construites sur le serveur, sous le nom `ghcr.io/devcyr403/cyrsoftlab-*:latest`, sans être publiées.
- Le dépôt du serveur suit `main` ; aucune modification locale n'y est faite.

### Reste

- SMTP dans `.env` (codes de connexion et e-mails de rendez-vous), puis redémarrage de l'API, du worker et de beat.
- Enregistrements DNS `stats`, `erreurs`, `etat` et `preprod`, puis `sudo certbot --nginx --expand` avec ces noms.
- Rubrique Site de l'admin (page « À compléter »), et décision sur l'indexation (cochée par défaut).
- Stockage S3 des sauvegardes ; ranger la clé age hors ligne.
- Comptes Uptime Kuma et GlitchTip, `SENTRY_DSN`.
- Redémarrage système en attente : à planifier avec les autres projets du serveur.
- Liste complète : `docs/a-renseigner.md`.

## 16 décembre 2026 : neige en production

Mise à jour du conteneur web sur le VPS pour livrer les effets saisonniers (PR #21). La neige reste désactivée : elle s'active depuis l'admin.

### Constat avant la mise à jour

- L'API était à jour : `GET /api/effets/saisonniers` répondait 200 avec `{"effets": []}`, la migration `effets` étant appliquée.
- Le web ne l'était pas : `/apercu-effets` répondait 404, l'image avait été construite avant la fusion des effets.
- `robots.txt` annonçait `http://localhost:3000/sitemap.xml`. Le service `web` de `docker-compose.prod.yml` n'a pas de `build.args` : une image construite sur le serveur sans `--build-arg NEXT_PUBLIC_SITE_URL` prend l'adresse par défaut du code. Seul le workflow de déploiement passait cet argument.

### Déroulé

1. Dépôt du serveur déjà sur `83feb57`, arbre propre.
2. Image web actuelle gardée sous le tag `cyrsoftlab-web:avant-neige`.
3. Reconstruction du web avec `--build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com` (une dizaine de minutes sur le serveur), puis `up -d --no-deps --wait web`.
4. Conteneur Caddy recréé (`--force-recreate`) pour lire le `Caddyfile` à jour : `/apercu-effets` seul peut être encadré par l'admin. Un montage de fichier unique peut ne pas suivre un fichier remplacé par `git pull`.

L'API, les migrations et le `.env` n'ont pas été touchés.

### Vérifié depuis l'extérieur

- `/apercu-effets` : 200, `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`.
- `/confidentialite` : 200, `DENY`, `frame-ancestors 'none'`.
- `/api/health` et `/api/effets/saisonniers` : 200.
- `robots.txt` : `Disallow: /apercu-effets` et sitemap en `https://cyrsoftlab.com/sitemap.xml`.
- Page d'accueil : aucune requête vers `/api/effets` (effet désactivé, rien n'est chargé).
- `/admin/login/` : 302.

### Écarts

- L'aperçu de l'admin n'a pas été regardé à l'écran (connexion requise). En-têtes et `SITE_URL` sont corrects.
- `/api/*` renvoie maintenant `X-Frame-Options: DENY` en double (valeurs identiques). Cause non cherchée.
- Pas de déploiement automatique : la mise à jour se fait à la main, comme pour la mise en ligne.

### Mettre à jour le web sur le serveur

Depuis `~/cyrsoftlab/infra`, avec `C="docker compose --env-file ../.env -f docker-compose.prod.yml -f docker-compose.nginx.yml"` :

```
git pull --ff-only
docker tag ghcr.io/devcyr403/cyrsoftlab-web:latest cyrsoftlab-web:avant-maj
$C build --build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com web
$C up -d --no-deps --wait web
$C up -d --no-deps --force-recreate --wait caddy   # seulement si le Caddyfile a changé
```

Retour en arrière : remettre le tag `avant-maj` (ou `avant-neige`) sur `ghcr.io/devcyr403/cyrsoftlab-web:latest`, puis `$C up -d --no-deps web`.

### Reste

- Activer et régler la neige dans l'admin (Réglages, Effets saisonniers) ; décocher « Activé » pour la couper tout de suite.
- Vérifier l'aperçu de l'admin sur le site réel.
- Ajouter `args: NEXT_PUBLIC_SITE_URL` au service `web` du compose pour ne plus dépendre de l'option en ligne de commande.
- Firefox en CI et Lighthouse CI avec l'effet actif, jamais lancés.

## 16 décembre 2026 : neige activée, appels internes vers l'API corrigés (PR #26)

### Constat

La neige a été activée dans l'admin de production (réglages par défaut : intensité moyenne, tout le site, tous les appareils, sans date de fin). `GET /api/effets/saisonniers` la renvoyait, mais aucun canvas n'apparaissait sur le site.

Cause : le serveur Next.js appelle l'API sur le réseau Docker (`http://api:8000`), sans passer par Caddy. Django, avec `SECURE_SSL_REDIRECT`, répondait 301 vers `https://api:8000/...`, que rien ne sert. Relevé depuis le conteneur web :

| Appel | Sans en-tête | Avec `X-Forwarded-Proto: https` |
| --- | --- | --- |
| `GET /api/site` | 301 | 200 |
| `GET /api/effets/saisonniers` | 301 | 200 |

Le défaut touchait aussi les contenus de l'admin (le site affichait les textes et réglages de repli depuis la mise en ligne) et le relais des erreurs du serveur vers GlitchTip (`POST /api/erreurs`).

### Correctif

`apps/web/lib/api-interne.ts` : `fetchInterne()` pose `X-Forwarded-Proto: https` sur les appels internes. `lib/site-data.ts`, `lib/effets/serveur.ts` et `instrumentation.ts` l'utilisent. Aucun changement côté API. Fusionné par la PR #26 (`e45cdb7`).

### Déploiement

Serveur passé sur `e45cdb7`, image web reconstruite avec `--build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com`, puis `up -d --no-deps --wait web`. Caddy, l'API et le `.env` n'ont pas été touchés. L'image précédente n'a pas été gardée sous un tag `avant-maj` avant le build : le seul tag de retour disponible reste `avant-neige`, antérieur aux effets.

### Vérifié

- Journaux de l'API après le redémarrage : `GET /api/site` et `GET /api/effets/saisonniers` en 200 depuis le conteneur web.
- Chromium (Playwright) sur `/confidentialite` : canvas plein écran présent, `aria-hidden="true"`, `pointer-events: none`, environ 3 000 pixels de flocons dessinés après 4 secondes.
- `/`, `/reserver`, `/mentions-legales`, `/api/health` : 200 ; `/solutions` : 307 vers `/#solutions` (prévu) ; sitemap en `https://cyrsoftlab.com/sitemap.xml`.

### Reste

- ~~Vérifier à l'écran que les textes saisis dans la rubrique Site de l'admin s'affichent.~~ Fait, voir l'entrée suivante.
- Un test qui couvrirait ce cas en CI : l'e2e tourne sans `SECURE_SSL_REDIRECT`, il ne pouvait pas voir le défaut.
- Points encore ouverts de l'entrée précédente : `args` du service `web` dans le compose, aperçu de l'admin, Firefox et Lighthouse CI avec l'effet actif.

## 16 décembre 2026 : contenus de l'admin vérifiés sur le site

### État de l'admin en production

La rubrique Site n'a encore jamais été remplie. Les fiches Identité, Coordonnées, Informations légales et Référencement ont été créées automatiquement vers 2 h 14 (UTC) et n'ont pas été modifiées. Les 239 textes du site ont leur valeur d'origine : `GET /api/site` n'envoie que les textes modifiés et n'en renvoie aucun. Seuls le nom et le slogan sont renseignés ; coordonnées, mentions légales et codes de vérification sont vides.

Le site affiche ce qui correspond : nom et slogan dans l'en-tête et le pied de page, aucune coordonnée dans le pied de page, « Les informations sur l'éditeur et l'hébergeur du site sont en cours de publication. » sur les mentions légales, `/conditions-generales` en 404, indexation ouverte.

Ces valeurs sont identiques aux valeurs de repli du site : la lecture seule ne permettait pas de savoir si le site lisait vraiment l'admin.

### Essai de bout en bout

Avec l'accord de Dev, modification temporaire du slogan en production (fiche Identité, enregistrée par le shell Django, donc avec les mêmes signaux que l'admin) :

1. 13:57:28 UTC : slogan d'essai enregistré ; la tâche `contenus.tasks.rafraichir_site` est reçue et réussit en 0,05 s.
2. 13:57:35 UTC : le slogan d'essai s'affiche sur `/mentions-legales`, sans redémarrage.
3. Slogan d'origine remis aussitôt ; `/`, `/mentions-legales` et `GET /api/site` le renvoient, plus aucune trace de l'essai.

Le slogan d'essai est resté visible environ une minute.

### Reste

- Remplir la rubrique Site de l'admin : coordonnées (e-mail, téléphone, WhatsApp), mentions légales (raison sociale, siège, hébergeur, directeur de la publication), codes de vérification Google et Bing si besoin.
- ~~Le test en CI du cas `SECURE_SSL_REDIRECT`~~ : fait, voir l'entrée suivante. Les points ouverts des entrées précédentes restent à faire.

## 16 décembre 2026 : test en CI des appels internes (PR #29)

Le défaut de la PR #26 ne se voyait qu'en production : l'e2e tourne avec les réglages de développement, sans `SECURE_SSL_REDIRECT`.

`apps/web/scripts/verifier-appels-internes.ts` (`pnpm --filter @cyrsoftlab/web verifier:appels-internes`) tourne dans le job e2e, après Playwright :

1. un relais devant l'API de test répond 301 à toute requête sans `X-Forwarded-Proto: https`, et transmet les autres ;
2. une seconde instance du site (`next start`, port 3300) est branchée sur ce relais ;
3. après vidage du cache « site », `/mentions-legales` doit afficher l'e-mail de la fiche Coordonnées et recevoir la configuration de la neige.

Échec si un appel est refusé, si l'une des deux données manque, ou si `/api/site` ou `/api/effets/saisonniers` n'est pas passé par le relais. L'étape pose l'e-mail et active la neige juste avant le script ; elle vient après Playwright, dont un test attend la neige désactivée.

### Vérifié

- CI de la PR #29 : « OK : 3 appels internes avec X-Forwarded-Proto: https, aucun refusé. »
- En local, contre une fausse API et avec l'en-tête retiré de `fetchInterne` : échec, avec les appels refusés et les deux données manquantes listés. Fichier remis ensuite.

### Limite

~~Le relais des erreurs (`POST /api/erreurs`) n'est pas couvert : il faudrait provoquer une erreur serveur dans le site.~~ Couvert depuis la PR #31, voir l'entrée suivante.

## 16 décembre 2026 : test en CI du relais des erreurs (PR #31)

Le script `verifier-appels-internes.ts` couvre maintenant le troisième appel interne, `POST /api/erreurs`, envoyé par `instrumentation.ts` quand le serveur du site rencontre une erreur.

- Route `app/interne/erreur-test/route.ts` : lève une erreur si `ERREUR_TEST_INTERNE=1`, répond 404 sinon. Seul le script pose la variable. La route est sous `/interne/`, que Caddy ne sert jamais depuis l'extérieur et que `robots.txt` exclut. ~~Elle arrive en production au prochain build du site.~~ En production depuis le redéploiement du 16 décembre, voir l'entrée suivante.
- Le script demande `/interne/erreur-test` (500 attendu), puis vérifie qu'un `POST /api/erreurs` portant ce chemin est passé par le relais et que l'API a répondu 204.

### Vérifié

- CI de la PR #31, sur les deux passages : « OK : 4 appels internes avec X-Forwarded-Proto: https, aucun refusé ; erreur serveur relayée (204). »
- En local, contre une fausse API : avec un `fetch` simple à la place de `fetchInterne` dans `instrumentation.ts`, échec et `POST /api/erreurs` listé parmi les appels refusés ; sans `ERREUR_TEST_INTERNE`, la route répond 404.

### Incident de CI

Le passage lancé par le push est resté bloqué plus de 30 minutes à l'installation des navigateurs Playwright, avant le build. Annulé puis relancé, il est passé. Le passage de la PR, identique, était vert.

## 16 décembre 2026 : redéploiement du site (main e963351)

Le serveur passe de `e45cdb7` à `e963351`. Entre les deux, seul le site change (route `/interne/erreur-test`, script de vérification, CI, docs) : l'API, Caddy, le `.env` et les migrations ne sont pas touchés.

- `git pull --ff-only` dans `~/cyrsoftlab`.
- Image précédente gardée sous le tag `cyrsoftlab-web:avant-maj`.
- Build de l'image `web` avec `--build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com`, puis `up -d --no-deps --wait web` : conteneur `healthy`.

Retour arrière : retaguer `cyrsoftlab-web:avant-maj` en `ghcr.io/devcyr403/cyrsoftlab-web:latest`, puis `up -d --no-deps web`.

### Vérifié

- `/`, `/reserver`, `/confidentialite`, `/mentions-legales`, `/solutions/restauration` et `/api/health` : 200. Le sitemap pointe sur `https://cyrsoftlab.com`.
- `/interne/erreur-test` : 404 depuis l'extérieur et en appel direct dans le conteneur, où `ERREUR_TEST_INTERNE` n'est pas posée.
- Journaux de l'API sur 3 minutes : 6 `GET /api/site` et 11 `GET /api/effets/saisonniers` venus du site, tous en 200.
- Chromium sur `/confidentialite` : la neige s'affiche (canvas présent, environ 3 000 pixels allumés).

## 16 décembre 2026 : suivi marketing administrable (lot 8)

Branche `lot-8/suivi-marketing`, partie de `main`. Spécification : `docs/lot-8-suivi-marketing.md`. Plan d'exécution : `docs/superpowers/plans/2026-12-16-suivi-marketing.md`.

### Fait

- **Admin** : rubrique Site > Suivi marketing, réservée à l'administrateur. Une fiche unique avec, par intégration, un interrupteur et seulement les champs utiles : Meta (identifiant du pixel), GA4 (identifiant de mesure), Google Ads (identifiant et libellé de conversion), TikTok (identifiant du pixel). Chaque champ a une aide qui dit où trouver la valeur. Une intégration active sans identifiant est refusée à l'enregistrement. Les identifiants sont contrôlés par format, parce qu'ils entrent dans des adresses de script.
- **API** : `GET /api/site` envoie un bloc `suivi` qui ne contient que les intégrations actives et complètes. Un enregistrement rafraîchit le site comme les autres réglages. Les migrations `0003` (table) et `0004` (permissions de l'administrateur) sont ajoutées.
- **Site** : bandeau de consentement (Tout refuser, Tout accepter, Personnaliser), deux catégories (mesure d'audience, publicité), choix gardé dans le navigateur sous la clé `cs-consent` avec les catégories proposées et la date en UTC, bouton « Gérer mes cookies » dans le pied de page. Le bandeau n'existe que si une intégration est active ; sans intégration, le site est inchangé.
- **Balises** : le module `apps/web/lib/suivi/` ajoute les scripts des fournisseurs après accord, sans script en ligne. Une page vue part à chaque page affichée ; les étapes `solution`, `reservation_debut` et la confirmation de réservation sont traduites en événements de chaque fournisseur (table dans la spec, code dans `lib/suivi/evenements.ts`). Aucun e-mail, nom ni jeton n'est transmis par le site.
- **Pages muettes** : `/rendez-vous/…`, `/mon-espace`, `/interne` et `/apercu-effets` ne chargent aucune balise ; si des balises sont déjà chargées, l'arrivée sur l'une d'elles recharge la page.
- **CSP** : `infra/Caddyfile`, bloc du site seulement, autorise les domaines des quatre fournisseurs. `pnpm --filter @cyrsoftlab/web suivi:verifier-csp` (étape de CI) contrôle que la liste de `lib/suivi/fournisseurs.ts` figure dans le fichier.
- **Page Confidentialité** : réécrite pour décrire les balises, leurs catégories et ce qu'elles reçoivent.

### Comment lancer

- API : `make lint` et `make test`.
- Site : `pnpm --filter @cyrsoftlab/web lint`, `pnpm -r typecheck`, `pnpm tokens && pnpm --filter @cyrsoftlab/web build`, `pnpm --filter @cyrsoftlab/web contenus:verifier`, `pnpm --filter @cyrsoftlab/web suivi:verifier-csp`.
- Playwright : `pnpm --filter @cyrsoftlab/web test:e2e`. Le fichier `suivi.spec.ts` pilote la vraie fiche de l'admin : il demande `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, l'API, Celery et Mailpit, comme `administration.spec.ts`. Il forme un projet à part, « suivi », qui s'exécute après tous les autres, parce qu'il modifie une fiche partagée. En local, `--project=suivi --no-deps` le lance seul.

### Vérifié

- `make lint` propre ; pytest : 247 tests passés (relancés à la fin de la session).
- `contenus:verifier` et `suivi:verifier-csp` passent. Le Caddyfile est validé par `caddy validate` (image Docker `caddy:2`) ; rien n'a été rechargé.
- Playwright, sur une base, une API (port 8010), un worker Celery et un site jetables : projet « suivi », 17 tests passés ; projet « ordinateur » (Chrome), 40 passés ; projet « mobile » limité à `site.spec.ts` et `reservation.spec.ts`, 8 passés et 1 ignoré (navigation au clavier, prévu par le test).
- Un test e2e a révélé un défaut du bandeau : le lien « Politique de confidentialité » n'était pas souligné (contraste de 1,37:1 avec le texte voisin). Corrigé. Un autre test échoue quand on remet l'ancien code qui laissait les balises actives après un lien interne vers une page muette.

### Pas vérifié

- Les scripts réels des fournisseurs : les tests les remplacent par un faux fichier et lisent les files d'attente des balises (`fbq.queue`, `dataLayer`, `ttq`). Le contrat de chaque balise, surtout celui de TikTok (écrit d'après l'extrait du fournisseur tel qu'on s'en souvenait), est à comparer à l'extrait actuel du Gestionnaire d'événements.
- Les projets Playwright firefox, safari, iphone et tablette, et le passage complet de `test:e2e` avec dépendances, qui est celui de la CI. La CI n'a pas encore tourné sur cette branche.
- Le rendu du bandeau sur de vrais appareils, au-delà des mesures du test mobile (390 × 844).
- La suppression des cookies au retrait du consentement : contrôlée par un script jetable, sans test dans le dépôt. Les noms de cookies sont à revérifier chez chaque fournisseur (`ttcsid` de TikTok n'est pas couvert).

### Reste

- ~~Déploiement : recharger Caddy pour la nouvelle CSP (accord de Dev requis), appliquer les migrations `0003` et `0004`.~~ Fait le 17 décembre, voir l'entrée suivante.
- L'administrateur saisit les identifiants réels dans Site > Suivi marketing.
- Essai en production avec Meta Pixel Helper, GA4 DebugView et TikTok Pixel Helper, et relevé des violations de CSP dans la console. Domaine à vérifier en premier : ceux de Google Ads (`googleadservices.com` ajouté ; un `frame-src` pour `td.doubleclick.net` n'est pas prévu).
- Dans les comptes des fournisseurs : désactiver la correspondance avancée automatique de Meta et de TikTok, et la mesure améliorée (historique, formulaires) de GA4. Le site ne le fait pas lui-même ; `fbq.disablePushState` est posé mais son effet est à confirmer avec Meta Pixel Helper.
- Page Confidentialité : relecture par un juriste. La ligne existante « Google et Anthropic traitent ces données hors du Togo » ne mentionne ni Meta ni TikTok ; à compléter ou confirmer par Dev.
- ~~En production, un texte de confidentialité déjà modifié dans l'admin ne suit pas le nouveau texte par défaut : vérifier la page avant d'activer une balise.~~ Aucun texte n'était modifié au déploiement : la page affiche le nouveau texte.
- Décision de Dev : une demande de rencontre qui attend validation de l'équipe compte comme conversion (c'est le cas dans le code). Les noms d'événements de la table de la spec sont à confirmer.
- Les statistiques internes restent hors consentement (sans cookie ni identifiant).

## 17 décembre 2026 : lot 8 en production (main 007cdac)

PR #33 fusionnée (CI verte, 14 contrôles), puis redéploiement. Le serveur passe de `e963351` à `007cdac`.

- Sauvegarde de la base avant la mise à jour : `~/sauvegardes-manuelles/avant-lot8-20261217T111440Z.dump` sur le serveur (format `pg_dump -Fc`, droits 600).
- Images en place gardées sous `cyrsoftlab-api:avant-lot8` et `cyrsoftlab-web:avant-lot8`.
- Build des images `api` et `web` (`--build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com`).
- Caddyfile contrôlé avec `caddy validate` dans un conteneur jetable, avant tout redémarrage.
- Redémarrage de `api` (migrations `0003_suivimarketing` et `0004_suivi_marketing_roles` appliquées au démarrage), puis `worker`, `beat` et `web`, puis `caddy` recréé (le Caddyfile est monté comme fichier : un rechargement aurait gardé l'ancienne version). Les cinq services sont `healthy`.

Le `.env`, le nginx du serveur et les autres services ne sont pas touchés.

Retour arrière : retaguer les deux images `avant-lot8` en `ghcr.io/devcyr403/cyrsoftlab-api:latest` et `ghcr.io/devcyr403/cyrsoftlab-web:latest`, revenir à `e963351` pour le Caddyfile, puis `up -d --no-deps` des services. Les migrations ajoutent une table et des permissions : les anciennes images devraient fonctionner avec (non testé) ; sinon, restaurer la sauvegarde.

### Vérifié

- `/`, `/reserver`, `/confidentialite`, `/mentions-legales`, `/solutions/restauration`, `/api/health` et le sitemap : 200. `/interne/erreur-test` : 404.
- L'en-tête `Content-Security-Policy` servi contient les domaines de Meta, Google et TikTok.
- `/api/site` renvoie `suivi: {}` : aucune intégration n'est active. Le bandeau et le bouton « Gérer mes cookies » sont absents, comme prévu. Dans Chromium sur `/confidentialite`, aucune requête vers un domaine extérieur, aucune erreur dans la console, et la neige s'affiche.
- La page Confidentialité affiche le nouveau texte (Meta, Google Ads et TikTok cités) ; aucun texte n'est modifié dans l'admin.
- `/admin/contenus/suivimarketing/` existe (redirection vers la connexion).
- Journaux de l'API, du site et du worker sur 3 minutes : aucune erreur.

### Reste

- Saisir les identifiants dans Site > Suivi marketing, puis faire l'essai avec les extensions des fournisseurs (voir l'entrée du lot 8).

## 17 décembre 2026 : ménage des branches et PR de Dependabot

### Branches

Supprimées en local et sur GitHub, après contrôle qu'elles étaient entièrement dans `main` : `lot-1/fondations` à `lot-6/lancement`, `lot-8/suivi-marketing`. Puis, sur GitHub, `phase-1/directions-creatives` et `phase-2/design-system` : dernier commit le 14 décembre, aucun commit absent de `main`, aucune PR ouverte depuis ces branches. Leur historique reste dans `main`.

### PR de Dependabot

Les 9 PR dataient du 15 décembre ; leur CI avait tourné sur un `main` d'avant les lots 7 et 8. Les PR gardées ont été relancées (`@dependabot rebase`) avant fusion.

Fusionnées, CI verte (14 contrôles) :

- #7 `actions/setup-node` 4.4.0 → 7.2.0 ;
- #8 `actions/upload-artifact` 4.6.2 → 7.0.2 ;
- #10 `docker/build-push-action` 6.19.2 → 7.4.0 (les échecs du 15 décembre, un test de l'API et un test Playwright mobile de réservation, ne se reproduisent pas) ;
- #12 `actions/checkout` 4.4.0 → 7.0.1 ;
- #13 `pnpm/action-setup` 5.0.0 → 6.1.1 (en conflit après les autres fusions, relancée).

#10 et #12 modifient aussi `deploy.yml`, que la CI n'exécute pas ; ce workflow reste inactif sans les secrets `VPS_*`.

Fermées, avec un commentaire sur chaque PR :

- #18 (groupe JavaScript) : TypeScript 7 casse le lint (« typescript-eslint does not support TS 7.0 ») et `@types/node` 26 ne correspond pas au Node 24 du site. La montée de Tailwind 4.3.3 → 4.3.5 reviendra dans la prochaine PR groupée.
- #9 Node 24 → 26 : l'image du site échoue sur `corepack enable` (code 127), Node 26 ne fournissant plus corepack.
- #11 Python 3.13 → 3.15 : la stack fixe Python 3.13, et la CI teste l'API en 3.13 seulement.
- #19 PostgreSQL 17 → 19 dans l'image de sauvegarde : les outils de sauvegarde restent à la version majeure de la base.

PR #36 : `.github/dependabot.yml` ignore désormais les versions majeures de `typescript`, `@types/node`, `node` et `postgres`, et les versions majeures et mineures de `python`.

CI de `main` après ces fusions, vérifiée le 18 décembre : verte sur tous les commits terminés depuis le 17 décembre 10 h (40 passages), jusqu'à `e490410`. Revérifiée ensuite sur `a1cfd43` (PR #46) : verte ; le passage de `e1d9790` (PR #45) avait été annulé par celui-ci, qui le contient. Dernière vérification sur `55e9d0d` (PR #47, tête de `main`) : verte. Désormais, l'état de la CI de `main` n'est noté ici qu'en cas d'échec. Quatre passages ont été annulés (`1bc19a3`, `c8c1242`, `b9326ea`, `c163e1c`, fusions des PR #36, #7, #8 et #10 à quelques secondes d'écart) : chaque nouveau passage sur `main` annule le précédent, et celui de `a2c8c9f`, qui les contient tous, est vert.

### Reste

- Passage à Node 26 (Dockerfile sans corepack, `.nvmrc`, `@types/node`) et à TypeScript 7 quand typescript-eslint le prendra en charge : à planifier.

## 17 décembre 2026 : lot 9, accueil mobile (branche `lot-9/home-mobile`)

Point de départ : quatre captures d'un iPhone (Safari, 420 × 912) et une critique de la page d'accueil, avec PRODUCT.md ajouté à la racine pour le contexte de design. Rien n'est fusionné dans `main` ni déployé.

### Fait

- **Une seule couche fixe en bas d'écran.** La pastille « Assistant » disparaît sur l'accueil mobile : l'avatar de l'assistant est dans la barre du bas (`MobileBar`). La barre a trois états : avatar seul à l'ouverture et à la conclusion, résumé du plan avec « Emporter mon plan » dans la zone de travail de l'atelier, « Réserver un échange » ailleurs. Le dock « Votre plan » n'existe plus sur mobile. Marge basse avec `safe-area-inset-bottom` ; le pied de page ne passe plus sous la barre. Sur les autres pages, la pastille reste.
- **Focus rendu à l'ouverture.** `openAssistant(opener)` transmet l'élément qui ouvre le panneau, et `Launcher` lui rend le focus à la fermeture (Safari ne focalise pas un bouton cliqué).
- **Téléphone-prototype lisible.** Le `zoom: .52` (texte à 7 px) est supprimé. Les deux écrans de 280 px défilent à l'horizontale (scroll-snap), le second dépasse du bord, un indicateur 1/2 est ajouté, et le rail reçoit le focus clavier. L'écran « Votre plan » affiche des emplacements en pointillés « Outil à ajouter » pour les outils pas encore posés. Le bouton « Version 3D » est masqué sur mobile (la 3D n'y est jamais chargée par défaut). Hero resserré : le téléphone apparaît à environ 28 % sous le texte sur 420 × 760.
- **Sélecteurs** (métier, situation IA) : une seule ligne en grille sur mobile. Le fil entre « Message », « Compris » et « Fait » ne s'effondrait plus à 0 px (`flex-basis` en colonne).
- **Braises sur mobile.** Nouveau moteur `lib/effets/braises.ts`, utilisé à la place de la neige quand l'écran fait moins de 768 px. Mêmes réglages d'admin (densité, vitesse, taille, opacité), couleurs tirées des tokens `--ember` et `--amber`, opacité plafonnée à 35 %, dessin découpé aux sections `.cs-stage` visibles. La neige reste en tablette et sur ordinateur. Le canvas des effets passe de `z-index` 35 à 15 : il ne recouvre plus la barre, le dock ni l'assistant.
- **Rythme.** Solutions en rail horizontal sur mobile ; marges de chapitre de 64 px au lieu de 96 sur mobile ; les trois boutons « Bientôt » désactivés de Prototypes sont remplacés par une ligne « Prototypes bientôt disponibles ».
- **Dock « Votre plan » inchangé sur tablette et ordinateur.** Son état masqué (`cs-dock--hidden`, ajouté en lot 2) n'était écrit que pour moins de 768 px, où le dock a disparu. Je l'avais d'abord étendu à toutes les largeurs, ce qui faisait échouer le test de l'établi sur iPad en CI (dock masqué quand les outils sont dans la moitié basse de l'écran). Le masquage est retiré, ainsi que l'observateur qui le pilotait.

### Vérifié

- `pnpm lint`, `pnpm typecheck` et `pnpm build` passent.
- Playwright sur les projets mobile (Pixel 7), iphone (WebKit) et ordinateur : accueil, assistant, accessibilité (axe sur 9 pages, deux thèmes) et effets, 106 tests passés, 8 ignorés. Nouveau fichier `e2e/accueil-mobile.spec.ts` : avatar et focus, barre du plan, une seule couche fixe, sélecteurs sur une ligne, taille du texte du téléphone, pas de débordement horizontal.
- Les braises ont été vues dans Chromium avec une API factice qui active la neige (la base de dev n'a pas la table des effets). Résultat : moteur `braises` sur 420 px, `neige` sur 1280 px.

### Limites

- Aucun test ne couvre les braises (le test des effets passe par la page d'aperçu de l'admin, qui n'affiche que la neige).
- Pas d'essai sur un iPhone réel : barres de Safari, `safe-area` et rendu WebKit des braises restent à regarder.
- Le téléphone du hero n'est qu'en partie visible au premier écran (texte de 5 lignes conservé).
- Non fait : le libellé « Étape 04 » du chapitre IA (il entre en collision avec les étapes 01 à 06 de Méthode) est un texte modifiable dans l'admin, à changer là-bas. L'étiquette [DÉMO] est conservée sur chaque carte : la règle du projet veut que chaque exemple la porte. Les quatre cartes « besoins » ne sont pas repliées.
- Le bouton 3D et la scène 3D n'ont pas été retouchés (le plan 3D n'affiche pas les emplacements en pointillés).

### Reste

- Regarder la branche sur un iPhone et un Android modeste, puis décider de la fusion.
- Décision de Dev : garder la neige sur tablette ou la remplacer aussi par les braises.

## 17 décembre 2026 : 3D par défaut sur les mobiles capables (branche `lot-9/3d-mobile`)

Le lot 9 avait masqué le bouton « Version 3D » sur mobile : la 3D n'y était plus accessible du tout. Correction, à la demande de Dev :

- Le bouton « Version 3D » / « Version légère » est de retour sur mobile.
- La 3D se charge d'office sur un mobile « capable » (`isCapableMobile` dans `HeroStage.tsx`) : au moins 6 cœurs, 8 Go ou plus quand le navigateur annonce la mémoire (Safari ne l'annonce pas : on se fie aux cœurs), pas d'économie de données, connexion 4g quand elle est mesurée, WebGL disponible, mouvement non réduit. Les autres mobiles gardent la version légère.
- Les critères sont volontairement stricts (cible : Android moyen de gamme en 3G). Ils sont à ajuster après des essais sur de vrais appareils.

Vu dans Chromium avec un profil capable simulé (rendu logiciel, 420 × 800) : le téléphone se déplie, les écrans sont lisibles en Jour et en Nuit. Non vu sur un vrai GPU, ni sur iPhone. Aucun test automatique de la 3D mobile (le rendu logiciel de la CI est trop lent pour s'y fier). Le poids de la scène 3D téléchargée sur mobile n'a pas été mesuré.

## 17 décembre 2026 : lot 9 en production (main 76e7038)

PR #38 (accueil mobile) et #40 (3D par défaut sur les mobiles capables) fusionnées, puis redéploiement du site. Le serveur passe de `007cdac` à `76e7038`. Seul le web change : l'API, Caddy, le `.env` et les migrations ne sont pas touchés.

- `git pull --ff-only` dans `~/cyrsoftlab`, image précédente gardée sous `cyrsoftlab-web:avant-lot9`.
- Build de l'image `web` avec `--build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com`, puis `up -d --no-deps --wait web` : conteneur `healthy`.

Retour arrière : retaguer `cyrsoftlab-web:avant-lot9` en `ghcr.io/devcyr403/cyrsoftlab-web:latest`, puis `up -d --no-deps web`.

### Vérifié

- `/`, `/reserver`, `/confidentialite`, `/mentions-legales`, `/solutions/restauration`, `/api/health` et le sitemap : 200.
- Chromium sur cyrsoftlab.com (420 × 800, mobile simulé), sans erreur de console ni débordement horizontal : barre du bas en mode « compact » avec l'avatar, pastille « Assistant » masquée, texte du téléphone à 15 px. Dans l'atelier, la barre affiche « Votre plan · 1 outil » et « Emporter mon plan ». L'avatar ouvre l'assistant.
- Les braises remplacent la neige sur mobile (`data-effet="braises"`). Profil standard (4 cœurs) : version légère et bouton « Version 3D ». Profil capable simulé (8 cœurs, 8 Go) : la 3D se charge, bouton « Version légère ».
- Aucune erreur dans les journaux du site sur 10 minutes, aucune réponse 5xx dans ceux de l'API.

### Reste

- Regarder le site sur un iPhone et un Android réels (barres de Safari, `safe-area`, rendu des braises, fluidité de la 3D). Les seuils de `isCapableMobile` sont à ajuster d'après ces essais.
- Décision de Dev : garder la neige sur tablette ou passer aussi aux braises.

## 17 décembre 2026 : mode diagnostic de la 3D (`?diag3d`)

Décision de Dev : la neige reste sur tablette.

Les seuils de `isCapableMobile` ne peuvent se fixer que sur des appareils réels. Ajout d'un panneau de mesure, visible seulement avec `?diag3d` dans l'adresse (aucun effet sans ce paramètre, rien n'est envoyé).

- Il affiche ce que le navigateur annonce : cœurs, mémoire, type de connexion, économie de données, taille et densité d'écran, agent utilisateur.
- Il indique si l'appareil est jugé capable, si la 3D est demandée, et le délai entre la demande et la première image.
- Il mesure la fluidité sur 5 secondes une fois la 3D affichée : images par seconde (moyenne et pire valeur) et nombre d'images de plus de 33 ms.

Comment s'en servir : ouvrir `https://cyrsoftlab.com/?diag3d` sur l'appareil, descendre jusqu'à la scène du téléphone, attendre une dizaine de secondes, puis faire une capture d'écran. Si la 3D n'est pas lancée d'office, toucher « Version 3D » : la mesure se fait aussi dans ce cas, ce qui renseigne les appareils jugés non capables.

Vérifié dans Chromium avec un profil capable simulé : le panneau s'affiche, le délai se mesure, il est absent sans le paramètre. Les images par seconde relevées en local (rendu logiciel) n'ont aucune valeur. Les seuils eux-mêmes restent inchangés tant qu'il n'y a pas de mesures réelles.

## 17 décembre 2026 : 3D d'office sur iPhone seulement

Décision de Dev, d'après les essais avec `?diag3d` sur un iPhone réel (iOS 18, Safari) et des simulations.

- L'iPhone annonce 4 cœurs, sans mémoire ni type de connexion. L'ancien seuil (6 cœurs) l'écartait, comme il écarterait probablement tous les iPhone : à confirmer sur un second modèle. La 3D demandée par le bouton s'est affichée en 1,5 s, rendu correct.
- `isCapableMobile` ne retient plus que l'iPhone (agent utilisateur), sauf s'il annonce 2 cœurs ou l'économie de données (`isWeakDevice`). Sur Android, la version légère est la valeur par défaut, avec le bouton « Version 3D ». Il n'y a pas de signal fiable pour trier les Android, et aucun n'a pu être essayé.
- Simulation Chromium avec GPU réel (profil Pixel 7, processeur ralenti 4× et 6×) : 60 images/s partout, seul le chargement ralentit (2,4 s à 6×). Cela mesure le coût processeur, pas celui d'un GPU d'Android moyen de gamme.

Limite : les images par seconde sur l'iPhone n'ont pas été relevées (la capture est partie avant la fin des 5 secondes de mesure). Le choix repose sur le rendu correct et sur la puissance habituelle des GPU d'iPhone. À contrôler avec une nouvelle capture de `?diag3d` après « Version 3D » : attendre 10 secondes sans faire défiler.

Vérifié en local (Chromium, GPU réel) : iPhone à 4 cœurs, 3D d'office ; iPhone à 2 cœurs, version légère ; Android à 8 cœurs et 8 Go, version légère.

## 18 décembre 2026 : 3D d'office sur iPhone en production, mesures sur iPhone réel

La règle « 3D d'office sur iPhone seulement » (PR #43, `be80bf4`) est en ligne. Mesures relevées avec `?diag3d` sur un iPhone réel (iOS 18, Safari, modèle non noté, onglet privé, batterie à 90 %), sans toucher « Version 3D » :

| Mesure | Valeur |
| --- | --- |
| Cœurs annoncés | 4 (mémoire et connexion non annoncées) |
| Jugé capable, 3D demandée | oui, oui |
| Délai jusqu'à la 3D | 406 ms |
| Images par seconde, moyenne sur 5 s | 55 |
| Images par seconde, pire valeur | 15 |
| Images de plus de 33 ms | 2 (sur 275 environ) |

La moyenne est correcte et le pire cas est un accroc isolé, sans doute la préparation des shaders au démarrage (non vérifié). Le rendu est correct. Les seuils ne changent pas.

Limites : un seul iPhone, dont le modèle n'est pas connu (l'iOS 18 exige au moins un iPhone XS). Le mode économie d'énergie n'a pas été essayé ; Safari y limite l'affichage à 30 images/s. Aucune mesure sur Android : la version légère y reste la valeur par défaut.

Vérifié en ligne avec Chromium (GPU réel) : iPhone à 4 cœurs, 3D d'office ; Android à 8 cœurs et 8 Go, version légère. Le cas de l'iPhone à 2 cœurs n'a pas pu être revérifié en ligne (deux essais expirés sur le poste de test, le site répondait normalement) ; il a été vérifié en local avant le déploiement.

Reste : mesurer un second iPhone et un Android quand un appareil sera disponible, et essayer le mode économie d'énergie.

## 18 décembre 2026 : Tailwind 4.3.5 en production (main ae1e75e)

Le serveur passe de `a1cfd43` à `ae1e75e`. Entre les deux : PR #37 de Dependabot (`tailwindcss` et `@tailwindcss/turbopack` de 4.3.3 à 4.3.5, versions correctives) et des entrées de journal. L'API, Caddy, le `.env` et les migrations ne sont pas touchés. La CI de `main` est verte sur `ae1e75e`.

Les quatre branches laissées par les PR de Dependabot fusionnées le 17 décembre (#7, #8, #10, #13) ont été supprimées sur GitHub : elles ne contenaient aucun commit absent de `main`. GitHub ne les avait pas supprimées seul, l'option « Automatically delete head branches » du dépôt semble désactivée (non vérifié dans les réglages).

- `git pull --ff-only` dans `~/cyrsoftlab`.
- Image précédente gardée sous le tag `cyrsoftlab-web:avant-tailwind`.
- Build de l'image `web` en tâche détachée, puis `up -d --no-deps --wait web` : conteneur `healthy`.

Erreur pendant le déploiement : le premier build a été lancé sans `--build-arg NEXT_PUBLIC_SITE_URL=https://cyrsoftlab.com`. Le site a servi un sitemap pointant sur `http://localhost:3000` pendant environ 25 minutes. Le build a été refait avec l'argument et le conteneur redémarré. Pour éviter que cela se reproduise, la valeur pourrait être lue depuis le `.env` dans `docker-compose.prod.yml` (non fait).

Retour arrière : retaguer `cyrsoftlab-web:avant-tailwind` en `ghcr.io/devcyr403/cyrsoftlab-web:latest`, puis `up -d --no-deps web`.

### Vérifié

- `/`, `/reserver`, `/confidentialite`, `/mentions-legales`, `/solutions/restauration` et `/api/health` : 200. `/interne/erreur-test` : 404.
- Sitemap et `robots.txt` pointent sur `https://cyrsoftlab.com` ; aucune mention de `localhost:3000` dans l'accueil.
- Chromium (Playwright), mode Jour, sur `/`, `/reserver` et `/confidentialite` : styles appliqués (fond, police Geist, tailles des titres), aucune erreur dans la console. Mode Nuit non revérifié.
