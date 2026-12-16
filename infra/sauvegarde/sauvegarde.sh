#!/bin/sh
# Sauvegarde des bases (application, Umami, GlitchTip) : pg_dump au format custom, chiffré pour la clé
# publique BACKUP_AGE_RECIPIENT, gardé 3 jours sur le VPS et 30 jours sur le stockage S3.
#
# Variables : PGHOST, PGUSER, PGPASSWORD, BACKUP_DATABASES (liste séparée par des espaces),
# BACKUP_AGE_RECIPIENT (clé publique age, « age1… »), BACKUP_DIR (défaut /sauvegardes),
# BACKUP_MEDIA_DIR (images de l'admin, facultatif), BACKUP_S3_BUCKET et les variables RCLONE_CONFIG_S3_* (vide : pas de copie hors du VPS).
set -eu

BACKUP_DIR="${BACKUP_DIR:-/sauvegardes}"
DATABASES="${BACKUP_DATABASES:-cyrsoftlab}"
STAMP="$(date -u +%Y-%m-%dT%H%MZ)"
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT manquant : clé publique age (age-keygen)}"

mkdir -p "$BACKUP_DIR"
for db in $DATABASES; do
  if ! psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$db'" | grep -q 1; then
    echo "Sauvegarde : base $db absente, ignorée."
    continue
  fi
  out="$BACKUP_DIR/$db-$STAMP.dump.age"
  # Le fichier en clair n'est jamais écrit sur le disque.
  pg_dump --format=custom --no-owner --dbname="$db" | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$out.tmp"
  mv "$out.tmp" "$out"
  echo "Sauvegarde : $out ($(du -h "$out" | cut -f1))."
done

# Images envoyées dans l'admin (logo, favicon, partage) : archive tar chiffrée de la même façon.
if [ -n "${BACKUP_MEDIA_DIR:-}" ] && [ -d "$BACKUP_MEDIA_DIR" ]; then
  out="$BACKUP_DIR/media-$STAMP.tar.age"
  tar -C "$BACKUP_MEDIA_DIR" -cf - . | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$out.tmp"
  mv "$out.tmp" "$out"
  echo "Sauvegarde : $out ($(du -h "$out" | cut -f1))."
fi

# Copie hors du VPS, puis nettoyage : 30 jours sur S3, 3 jours sur le VPS.
if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  rclone copy "$BACKUP_DIR" "s3:$BACKUP_S3_BUCKET/postgres" --include "*-$STAMP.dump.age" --include "media-$STAMP.tar.age"
  rclone delete "s3:$BACKUP_S3_BUCKET/postgres" --min-age 30d
  echo "Sauvegarde : copiée sur s3:$BACKUP_S3_BUCKET/postgres."
else
  echo "Sauvegarde : BACKUP_S3_BUCKET vide, aucune copie hors du VPS."
fi
find "$BACKUP_DIR" \( -name "*.dump.age" -o -name "*.tar.age" \) -mtime +3 -delete
