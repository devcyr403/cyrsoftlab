#!/bin/sh
# Restaure une sauvegarde chiffrée dans une base.
#
#   restauration.sh <fichier.dump.age | s3:chemin/fichier.dump.age> <base cible> <fichier de clé age>
#
# La base cible est vidée puis recréée. La clé privée age ne vit pas sur le VPS : la copier le temps
# de la restauration, puis l'effacer. Variables PGHOST, PGUSER, PGPASSWORD comme pour la sauvegarde.
set -eu

SOURCE="${1:?fichier de sauvegarde manquant}"
TARGET="${2:?base cible manquante}"
KEY="${3:?fichier de clé age manquant}"

if [ "${SOURCE#s3:}" != "$SOURCE" ]; then
  tmp="$(mktemp)"
  rclone copyto "$SOURCE" "$tmp"
  SOURCE="$tmp"
fi

psql -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"$TARGET\" WITH (FORCE)" -c "CREATE DATABASE \"$TARGET\""
age --decrypt --identity "$KEY" "$SOURCE" | pg_restore --no-owner --exit-on-error --dbname="$TARGET"
echo "Restauration : $TARGET restaurée depuis $1."
