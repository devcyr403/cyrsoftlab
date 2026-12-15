#!/bin/sh
# Préparation d'un VPS Ubuntu ou Debian neuf pour CyrSoftLab. À lancer une fois, en root, depuis la console
# Hostinger (pas depuis une session SSH qu'on risque de couper) :
#
#   SSH_PORT=2222 DEPLOY_KEY="ssh-ed25519 AAAA… deploy@github" ADMIN_KEY="ssh-ed25519 AAAA… dev" sh preparer-vps.sh
#
# Effets : utilisateur « deploy » (clés SSH, groupe docker), Docker, SSH par clé seulement sur SSH_PORT,
# connexion root interdite, pare-feu (80, 443, SSH_PORT), Fail2ban sur SSH, mises à jour de sécurité
# automatiques. Garder la console ouverte et tester la connexion sur le nouveau port avant de la fermer.
set -eu

: "${SSH_PORT:?SSH_PORT manquant (port SSH déplacé, ex. 2222)}"
: "${DEPLOY_KEY:?DEPLOY_KEY manquant (clé publique utilisée par GitHub Actions)}"
: "${ADMIN_KEY:?ADMIN_KEY manquant (clé publique de la personne qui administre le serveur)}"

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get -y upgrade
apt-get -y install ca-certificates curl ufw fail2ban unattended-upgrades rsync

# Docker (dépôt officiel).
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi

# Utilisateur de déploiement.
id deploy >/dev/null 2>&1 || adduser --disabled-password --gecos "" deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
printf '%s\n%s\n' "$DEPLOY_KEY" "$ADMIN_KEY" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
install -d -o deploy -g deploy /home/deploy/cyrsoftlab

# SSH : clé seulement, pas de root, port déplacé.
cat > /etc/ssh/sshd_config.d/10-cyrsoftlab.conf <<CONF
Port $SSH_PORT
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers deploy
CONF
sshd -t

# Pare-feu : web et SSH seulement. Docker publie 80 et 443 lui-même ; ufw couvre le reste.
ufw default deny incoming
ufw default allow outgoing
ufw allow "$SSH_PORT"/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

# Fail2ban sur SSH (port déplacé).
cat > /etc/fail2ban/jail.d/sshd.local <<CONF
[sshd]
enabled = true
port = $SSH_PORT
maxretry = 5
bantime = 1h
CONF
systemctl enable --now fail2ban
systemctl restart fail2ban

# Mises à jour de sécurité automatiques.
dpkg-reconfigure -f noninteractive unattended-upgrades

systemctl restart ssh 2>/dev/null || systemctl restart sshd
echo "VPS prêt. Tester : ssh -p $SSH_PORT deploy@<adresse> (sans fermer cette console)."
