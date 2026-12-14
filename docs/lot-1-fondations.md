# Lot 1 — Fondations

Objectif : un monorepo qui démarre en une commande en local, une CI verte, et une première page du site aux couleurs Forge (Jour/Nuit) qui parle à l'API Django. Le déploiement sur le VPS est préparé mais pas encore lancé (accès VPS et domaine à fournir).

Branche : `lot-1/fondations`.

## 1. Monorepo

- Gestionnaire Node : pnpm (workspaces) pour `apps/web` et `packages/tokens`.
- Python : `uv` pour `apps/api` (fichier `pyproject.toml`, verrou `uv.lock`).
- À la racine : `README.md` mis à jour (comment lancer), `.editorconfig`, `.gitignore` (Node, Python, `.env`), `Makefile` avec au minimum `make dev`, `make test`, `make lint`.

## 2. Tokens du design system

- `packages/tokens` : un script (TypeScript) lit `design-system/project/tokens.json` et génère :
  - `dist/tokens.css` : variables CSS, thème `nuit` par défaut sur `:root` et `[data-theme="nuit"]`, thème `jour` sur `[data-theme="jour"]` (même logique que `design-system/project/tokens.css`) ;
  - `dist/tailwind.css` (ou preset Tailwind) qui expose ces variables comme couleurs, rayons, espacements et familles de polices.
- La génération tourne au `pnpm install` / `pnpm build` et en CI.

## 3. Site — `apps/web`

- Next.js 16, App Router, TypeScript strict, ESLint, Tailwind branché sur les tokens générés.
- Polices : Bricolage Grotesque, Geist, Geist Mono via `next/font/google` (auto-hébergées au build).
- Mode Jour/Nuit : suit `prefers-color-scheme`, Nuit par défaut, choix retenu (`localStorage` clé `cs-theme`), **sans flash** au chargement (script inline dans le `<head>`).
- Composants de base reproduits depuis le design system (`design-system/project/components/`) : `ThemeToggle`, `Button` (pill, ember, glass, ghost), `Tag`. Mêmes noms, mêmes variantes.
- Page d'accueil provisoire : en-tête (logo texte « CyrSoftLab », menu, ThemeToggle, bouton « Réserver un échange »), titre « Vous avez l'idée. Nous la forgeons. », fond « foyer » (classe équivalente à `cs-stage`), et un encart qui affiche l'état de l'API (`/api/health`).
- `prefers-reduced-motion` respecté.

## 4. API — `apps/api`

- Django 6.1, Python 3.13, réglages découpés (`config/settings/base.py`, `dev.py`, `prod.py`) lus depuis l'environnement (`django-environ` ou équivalent).
- PostgreSQL 17, Redis ; Celery + Celery Beat configurés (une tâche de test `ping`).
- Django Ninja monté sur `/api/` avec `GET /api/health` → `{"status": "ok", "db": true, "redis": true}`.
- django-allauth installé et configuré pour la **connexion par code** (sans mot de passe pour les visiteurs) ; écrans non stylés à ce stade.
- Admin Django avec le thème **Unfold**, couleurs principales reprises des tokens (`ember`, fonds `bg`), accessible sur `/admin/` ; 2FA prévue pour l'équipe (django-allauth MFA).
- Modèle `User` personnalisé dès maintenant (e-mail comme identifiant), pour éviter une migration douloureuse plus tard.
- E-mails : django-anymail / SMTP configuré par variables d'environnement ; en dev, envoi vers Mailpit.
- Tests pytest-django : santé de l'API, création d'utilisateur.

## 5. Docker et infra — `infra/`

- `docker-compose.dev.yml` : `postgres`, `redis`, `mailpit`, `api` (rechargement auto), `worker`, `beat`, `web` (dev server). `make dev` lance le tout.
- `docker-compose.prod.yml` : `caddy`, `web` (build standalone), `api` (Gunicorn + Uvicorn), `worker`, `beat`, `postgres`, `redis`, `umami`. Healthchecks sur chaque service.
- `Caddyfile` : `{$DOMAIN}` → `web`, `/api/*` et `/admin/*` → `api`, en-têtes de sécurité (HSTS, CSP de base, X-Content-Type-Options…).
- `.env.example` à la racine et par app : toutes les variables, les inconnues vides avec `# À fournir` (DOMAIN, SMTP_*, GOOGLE_*, LLM_*).

## 6. Intégration continue — `.github/workflows/`

- `ci.yml` sur chaque push et PR : pnpm install, génération des tokens, lint + typecheck + build du site ; uv sync, ruff, tests Django avec services Postgres et Redis.
- `deploy.yml` : construction et envoi des images sur GitHub Container Registry, puis déploiement SSH sur le VPS. **Désactivé** tant que les secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` ne sont pas définis (le workflow s'arrête proprement s'ils manquent).

## Critères de validation

- [ ] `make dev` démarre tout ; le site répond sur `http://localhost:3000`, l'API sur `http://localhost:8000/api/health`, l'admin Unfold sur `/admin/`.
- [ ] La page d'accueil affiche le titre, le foyer, les boutons du design system, et l'état « API : ok ».
- [ ] Jour/Nuit fonctionne sans flash, choix retenu après rechargement.
- [ ] Une couleur changée dans `tokens.json` change le site après régénération.
- [ ] `make test` et `make lint` passent ; la CI est verte sur la branche.
- [ ] Aucun secret dans le dépôt ; `.env.example` complet.
- [ ] `docs/journal.md` explique comment lancer le projet et ce qui reste à fournir.

Hors périmètre de ce lot : la 3D, les sections du site, la réservation, l'assistant, le déploiement réel.
