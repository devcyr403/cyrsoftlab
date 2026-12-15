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
