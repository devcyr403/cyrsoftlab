#!/bin/sh
# Crée la base de GlitchTip et, si PREPROD_DB_PASSWORD est renseigné, celle de la pré-production.
# Ne s'exécute qu'au premier démarrage de PostgreSQL ; sur une base existante, voir docs/lancement.md.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v pw="$GLITCHTIP_DB_PASSWORD" <<'SQL'
CREATE USER glitchtip WITH PASSWORD :'pw';
CREATE DATABASE glitchtip OWNER glitchtip;
SQL
if [ -n "${PREPROD_DB_PASSWORD:-}" ]; then
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -v pw="$PREPROD_DB_PASSWORD" <<'SQL'
CREATE USER preprod WITH PASSWORD :'pw';
CREATE DATABASE cyrsoftlab_preprod OWNER preprod;
SQL
fi
