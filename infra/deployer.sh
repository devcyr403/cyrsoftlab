#!/bin/sh
# Déploiement sur le VPS, lancé par .github/workflows/deploy.yml (ou à la main) depuis ~/cyrsoftlab/infra.
#
#   ./deployer.sh prod <tag>      production : sauvegarde, mise à jour, retour en arrière si échec
#   ./deployer.sh preprod <tag>   pré-production (infra/docker-compose.preprod.yml)
#
# Le tag est le SHA du commit dont les images sont sur GitHub Container Registry. Les migrations Django
# s'appliquent au démarrage du conteneur api. Un retour en arrière remet les images précédentes mais ne
# défait pas une migration : les migrations doivent rester compatibles avec la version d'avant.
set -eu

TARGET="${1:?cible manquante : prod ou preprod}"
TAG="${2:?tag manquant (SHA du commit)}"
cd "$(dirname "$0")"

if [ "$TARGET" = "preprod" ]; then
  export IMAGE_TAG="$TAG"
  compose="docker compose --env-file ../.env.preprod -f docker-compose.preprod.yml"
  $compose pull
  $compose up -d --wait --wait-timeout 300 --remove-orphans
  $compose exec -T preprod-api python manage.py shell -c \
    "from contenus.tasks import rafraichir_site; rafraichir_site()" || true
  echo "Pré-production à jour ($TAG)."
  exit 0
fi

[ "$TARGET" = "prod" ] || { echo "Cible inconnue : $TARGET"; exit 2; }
compose="docker compose --env-file ../.env -f docker-compose.prod.yml"
# Serveur partagé avec un nginx existant (SITE_SCHEME=http dans .env) : Caddy sur 127.0.0.1:8080.
if grep -qx 'SITE_SCHEME=http' ../.env 2>/dev/null; then
  compose="$compose -f docker-compose.nginx.yml"
fi
STATE=../.version-prod
PREVIOUS="$(cat "$STATE" 2>/dev/null || echo latest)"

# 1. Sauvegarde juste avant la mise à jour (si le service tourne déjà).
if $compose ps --status running --services 2>/dev/null | grep -qx sauvegarde; then
  $compose exec -T sauvegarde sauvegarde.sh || echo "Attention : sauvegarde avant déploiement en échec."
fi

# 2. Nouvelles images, migrations de GlitchTip, puis mise à jour avec attente des contrôles de santé.
export IMAGE_TAG="$TAG"
$compose pull web api worker beat
$compose build sauvegarde
$compose run --rm glitchtip-migrate || echo "Attention : migrations de GlitchTip en échec."
if $compose up -d --wait --wait-timeout 300 --remove-orphans; then
  echo "$TAG" > "$STATE"
  # Les pages construites en CI portent les textes d'origine : on les fait relire depuis l'admin.
  $compose exec -T api python manage.py shell -c \
    "from contenus.tasks import rafraichir_site; print('Site rafraîchi.' if rafraichir_site() else 'Rafraîchissement non configuré.')" \
    || echo "Attention : rafraîchissement du site en échec (les pages se mettent à jour d'elles-mêmes sous 5 minutes)."
  echo "Production à jour ($TAG, précédente : $PREVIOUS)."
  docker image prune -f > /dev/null
  exit 0
fi

# 3. Échec : retour aux images précédentes.
echo "Échec des contrôles de santé : retour à $PREVIOUS."
$compose logs --tail 80 api web || true
export IMAGE_TAG="$PREVIOUS"
$compose up -d --wait --wait-timeout 300 --remove-orphans web api worker beat
exit 1
