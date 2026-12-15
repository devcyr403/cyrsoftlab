# cyrsoftlab

Plateforme vitrine de CyrSoftLab : site immersif « Forge », assistant IA, réservation de rendez-vous et tableau de bord. Les règles du projet sont dans `CLAUDE.md`, l'architecture dans `docs/phase-3-architecture.md`.

## Contenu du dépôt

| Dossier | Ce qu'il contient |
|---|---|
| `apps/web/` | Site public Next.js 16 (App Router, TypeScript strict, Tailwind CSS 4). |
| `apps/api/` | API Django 6.1 : Django Ninja, django-allauth, admin Unfold, Celery. |
| `packages/tokens/` | Générateur des variables CSS et du thème Tailwind à partir de `design-system/project/tokens.json`. |
| `infra/` | Dockerfiles, Compose de développement et de production, Caddyfile. |
| `docs/` | Directions créatives, architecture, spécifications des lots, journal de bord (`docs/journal.md`). |
| `design-system/project/` | Design system « Forge » (tokens Jour/Nuit, charte, composants), synchronisé avec Claude Design. Ne pas modifier à la main. |
| `maquettes/project/` | Maquettes Claude Design. Référence. |
| `prototype-3d/` | Prototype 3D de l'ouverture (three.js). Référence. |

## Lancer le projet en local

Prérequis : Docker Desktop, Node 24 avec pnpm 11, uv (qui installe Python 3.13 au besoin).

```sh
make install   # dépendances Node et Python, génération des tokens
make dev       # toute la pile dans Docker
```

| Service | Adresse |
|---|---|
| Site | http://localhost:3000 |
| API | http://localhost:8000/api/health |
| Admin (Unfold) | http://localhost:8000/admin/ |
| E-mails de dev (Mailpit) | http://localhost:8025 |

PostgreSQL et Redis de la pile sont exposés sur les ports 5433 et 6380 de la machine, pour ne pas gêner une installation locale sur 5432 et 6379.

Autres commandes : `make test`, `make e2e` (Playwright et axe sur le build de production), `make lint`, `make tokens`, `make superuser`, `make logs`, `make down`. `make help` les liste toutes.

Aucun fichier `.env` n'est nécessaire en développement. Les modèles `.env.example` (racine, `apps/api/`, `apps/web/`) décrivent toutes les variables ; celles marquées `# À fournir` restent à renseigner pour la production.

## Où en est le projet

- [x] Phase 1 : direction créative
- [x] Phase 2 : design system, maquettes, prototype 3D
- [x] Phase 3 : architecture technique (`docs/phase-3-architecture.md`)
- [ ] Développement en 6 lots. Lot 1 (fondations) : PR #1, en attente de validation. Lot 2 (site vitrine) : branche `lot-2/site-vitrine`, en attente de validation.
- [ ] Tests, sécurité et mise en ligne (lot 6)
