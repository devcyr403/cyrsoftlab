# CyrSoftLab — commandes du monorepo. `make help` pour la liste.
SHELL := /bin/bash
.DEFAULT_GOAL := help

COMPOSE_DEV := docker compose -f infra/docker-compose.dev.yml
API := cd apps/api && env -u VIRTUAL_ENV uv run

.PHONY: help install tokens dev down logs ps migrate superuser test test-web test-api e2e lint lint-web lint-api format

help: ## Affiche cette aide
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

install: ## Installe les dépendances Node (pnpm) et Python (uv) en local
	pnpm install --frozen-lockfile
	cd apps/api && env -u VIRTUAL_ENV uv sync --frozen

tokens: ## Régénère les variables CSS et le thème Tailwind depuis tokens.json
	pnpm tokens

dev: ## Démarre toute la pile de dev (site :3000, API :8000, Mailpit :8025)
	$(COMPOSE_DEV) up --build --detach --wait
	@echo ""
	@echo "  Site    http://localhost:3000"
	@echo "  API     http://localhost:8000/api/health"
	@echo "  Admin   http://localhost:8000/admin/"
	@echo "  E-mails http://localhost:8025"
	@echo ""
	@echo "  Journaux : make logs · Arrêt : make down"

down: ## Arrête la pile de dev (les données PostgreSQL sont conservées)
	$(COMPOSE_DEV) down

logs: ## Suit les journaux de la pile de dev
	$(COMPOSE_DEV) logs -f --tail=100

ps: ## État des services de dev
	$(COMPOSE_DEV) ps

migrate: ## Applique les migrations Django dans le conteneur
	$(COMPOSE_DEV) exec api python manage.py migrate

superuser: ## Crée un compte de l'équipe (admin)
	$(COMPOSE_DEV) exec api python manage.py createsuperuser

test: test-web test-api ## Lance tous les tests

test-web: ## Tests du générateur de tokens
	pnpm --filter @cyrsoftlab/tokens test

e2e: ## Tests de bout en bout du site (Playwright et axe, sur le build de production)
	pnpm tokens && pnpm --filter @cyrsoftlab/web build && pnpm --filter @cyrsoftlab/web test:e2e

test-api: ## Tests Django (démarre PostgreSQL et Redis de dev si besoin)
	$(COMPOSE_DEV) up --detach --wait postgres redis
	$(API) pytest

lint: lint-web lint-api ## Lint et vérification des types (site et API)

lint-web:
	pnpm tokens
	pnpm --filter @cyrsoftlab/web lint
	pnpm -r typecheck

lint-api:
	$(API) ruff check .
	$(API) ruff format --check .

format: ## Reformate le code Python
	$(API) ruff format .
	$(API) ruff check --fix .
