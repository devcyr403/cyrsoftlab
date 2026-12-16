# Sauvegardes de PostgreSQL : pg_dump chaque nuit, chiffrement age, copie vers un stockage S3 (rclone).
FROM postgres:19-alpine
RUN apk add --no-cache age rclone tzdata
COPY sauvegarde.sh restauration.sh /usr/local/bin/
COPY crontab /etc/crontabs/root
RUN chmod +x /usr/local/bin/sauvegarde.sh /usr/local/bin/restauration.sh
# crond au premier plan ; les journaux partent sur la sortie standard du conteneur.
CMD ["crond", "-f", "-l", "6"]
