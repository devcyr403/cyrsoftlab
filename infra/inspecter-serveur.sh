#!/bin/sh
# Inspection en lecture seule d'un serveur déjà en service, avant d'y installer CyrSoftLab.
# Ne modifie rien. À lancer sur le serveur avec sudo pour voir la configuration de nginx et Docker :
#
#   sudo sh inspecter-serveur.sh > inspection.txt 2>&1
#
# Le résultat ne contient ni mot de passe ni clé privée ; le relire avant de le transmettre
# (les noms de domaines des autres sites y figurent).

section() { printf '\n===== %s =====\n' "$1"; }

section "Système"
uname -sr
grep -E '^(PRETTY_NAME|VERSION_ID)=' /etc/os-release
uptime
nproc
free -h | sed -n 2p
df -h / /var/lib/docker 2>/dev/null

section "Ports en écoute"
ss -tlnp 2>/dev/null || netstat -tlnp 2>/dev/null

section "Services actifs"
systemctl list-units --type=service --state=running --no-pager --plain 2>/dev/null | awk '{print $1}'

section "nginx : version et sites"
nginx -v 2>&1
ls -l /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null
# Noms de domaine, ports et destinations de chaque site (sans les chemins des clés).
grep -rhE '^\s*(server_name|listen|proxy_pass|root)\s' /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null | sed 's/^\s*//' | sort | uniq -c

section "Certificats (Let's Encrypt)"
ls /etc/letsencrypt/live/ 2>/dev/null || echo "aucun dossier /etc/letsencrypt/live"
command -v certbot >/dev/null && certbot certificates 2>/dev/null | grep -E 'Certificate Name|Domains|Expiry'

section "Docker"
if command -v docker >/dev/null; then
  docker version --format 'Docker {{.Server.Version}}' 2>/dev/null
  docker compose version 2>/dev/null
  docker ps -a --format '{{.Names}} | {{.Image}} | {{.Status}} | {{.Ports}}'
  docker network ls --format '{{.Name}}'
else
  echo "Docker absent"
fi

section "Bases de données sur l'hôte"
for s in postgresql mysql mariadb redis-server; do systemctl is-active "$s" >/dev/null 2>&1 && echo "$s actif"; done

section "Pare-feu"
ufw status verbose 2>/dev/null || echo "ufw absent ou inactif"
command -v fail2ban-client >/dev/null && fail2ban-client status 2>/dev/null

section "SSH (réglages effectifs)"
sshd -T 2>/dev/null | grep -E '^(port|permitrootlogin|passwordauthentication|allowusers) '

section "Utilisateurs avec un shell"
awk -F: '$7 ~ /(bash|sh|zsh)$/ {print $1}' /etc/passwd

section "Tâches planifiées"
ls /etc/cron.d/ 2>/dev/null
crontab -l 2>/dev/null | grep -v '^#'
