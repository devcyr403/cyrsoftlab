# Mise en ligne de CyrSoftLab

Liste de contrôle pour la première mise en ligne de `cyrsoftlab.com` sur le VPS Hostinger (189.105.37.90). Les étapes se font dans l'ordre ; chacune indique ce qu'il faut vérifier avant de passer à la suivante. Les fichiers cités sont dans le dépôt.

Le serveur héberge déjà d'autres services derrière nginx. Rien n'y est modifié avant l'inspection en lecture seule de l'étape 3. Les informations du site (nom, logo, coordonnées, réseaux, mentions légales, textes, référencement) ne passent plus par des variables : elles se saisissent dans l'admin après le premier déploiement (étape 8). La liste complète de ce qui reste à fournir est dans `docs/a-renseigner.md`.

## 1. À réunir avant de commencer

| Élément | Où il sert | Qui le fournit |
| --- | --- | --- |
| Accès à la zone DNS de `cyrsoftlab.com` (hPanel Hostinger) | DNS, DKIM | Dev |
| Accès SSH au VPS avec `sudo` (compte `dev`) | inspection, installation, secrets GitHub | Dev |
| Boîte mail pro Hostinger : serveur SMTP, identifiant, mot de passe, adresse d'expéditeur | `SMTP_*`, `DEFAULT_FROM_EMAIL` | Dev |
| Projet Google Cloud avec l'API Google Agenda, identifiants OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALENDAR_ID` | Dev |
| Clé de l'API Anthropic et budget mensuel | `LLM_API_KEY`, `LLM_BUDGET_MENSUEL` | Dev |
| Stockage compatible S3 (Backblaze B2 ou Cloudflare R2) : compartiment, point d'accès, clés | `BACKUP_S3_*` | Dev |
| Nom, logo, favicon, coordonnées, WhatsApp, réseaux, informations légales, adresse d'alerte | admin, rubrique Site (étape 8) | Dev |

La politique de confidentialité et les mentions légales doivent être relues par un juriste avant l'ouverture au public.

## 2. DNS

État relevé le 16 décembre 2026 : `cyrsoftlab.com` a un enregistrement A vers 189.105.37.90 et `www` un CNAME vers le domaine ; la messagerie a ses MX Hostinger, un SPF (`include:_spf.mail.hostinger.com`), un DMARC en `p=none` et un TXT `facebook-domain-verification` à garder. Aucun DKIM n'a été trouvé (sélecteurs `hostingermail1` à `3` et `default` testés) et les sous-domaines ci-dessous n'existent pas.

Dans la zone du domaine, créer des enregistrements A (et AAAA si le VPS a une adresse IPv6) vers 189.105.37.90 pour :

- `stats` (Umami) ;
- `erreurs` (GlitchTip) ;
- `etat` (Uptime Kuma) ;
- `preprod` (pré-production).

Pour les e-mails envoyés par le site, activer DKIM dans hPanel (Emails, Authentification) et publier l'enregistrement proposé. Le SPF existant convient. Commencer DMARC en `p=none` avec une adresse de rapport, puis passer en `quarantine` après deux semaines sans échec. Vérifier le plafond d'envoi quotidien de l'offre Hostinger (à confirmer auprès de Hostinger).

Vérification : `dig +short <nom>` renvoie 189.105.37.90 pour le domaine, `www` et les quatre sous-domaines.

## 3. Préparer le VPS

### 3.1 Inspecter le serveur (obligatoire, lecture seule)

```sh
scp infra/inspecter-serveur.sh dev@189.105.37.90:
ssh dev@189.105.37.90 'sudo sh inspecter-serveur.sh > inspection.txt'
```

Le script ne modifie rien. Il relève le système, les ports ouverts, les services, les sites et certificats nginx, Docker, les bases, le pare-feu, les réglages SSH et les tâches planifiées. Relire `inspection.txt` (il ne contient pas de mot de passe, mais peut contenir des noms de domaines d'autres clients : ne pas le publier) et décider avec Dev :

- **Serveur partagé** (cas attendu : nginx occupe déjà 80 et 443) : suivre 3.2.
- **Serveur neuf**, sans autre service : suivre 3.3.

Points à vérifier dans l'inspection : le port 8080 est libre sur 127.0.0.1 ; Docker est présent ou peut être installé ; les réseaux Docker existants sont bien dans 172.16.0.0/12 (sinon adapter `PROXIES_DE_CONFIANCE`) ; l'espace disque libre dépasse 15 Go.

### 3.2 Serveur partagé, derrière le nginx existant

Le pare-feu, le port SSH et la configuration des autres sites ne changent pas.

1. Installer Docker s'il manque (paquet officiel `docker-ce` et le plugin compose), et ajouter le compte de déploiement au groupe `docker`.
2. Créer `~/cyrsoftlab` pour le compte de déploiement (le workflow y copie `infra/`).
3. Dans `.env` (étape 4) : `SITE_SCHEME=http` et `PROXIES_DE_CONFIANCE=172.16.0.0/12`. `deployer.sh` ajoute alors `docker-compose.nginx.yml` : Caddy écoute seulement sur `127.0.0.1:8080`, sans certificat.
4. Copier `infra/nginx/cyrsoftlab.conf` dans `/etc/nginx/sites-available/`, le lier dans `sites-enabled`, puis `sudo nginx -t` et `sudo systemctl reload nginx`. Ce fichier ne concerne que les noms de `cyrsoftlab.com`.
5. Certificats : `sudo certbot --nginx -d cyrsoftlab.com -d www.cyrsoftlab.com -d stats.cyrsoftlab.com -d erreurs.cyrsoftlab.com -d etat.cyrsoftlab.com -d preprod.cyrsoftlab.com`. certbot ajoute le port 443 et la redirection depuis le port 80, et renouvelle seul.

Vérification : `curl -I https://cyrsoftlab.com` répond (502 tant que la pile n'est pas lancée) avec un certificat valide, et les autres sites du serveur répondent comme avant.

### 3.3 Serveur neuf

Depuis la console Hostinger, en root (pas depuis une session SSH, qui peut se couper au changement de port) :

```sh
SSH_PORT=2222 DEPLOY_KEY="ssh-ed25519 AAAA… deploy@github" ADMIN_KEY="ssh-ed25519 AAAA… dev" sh preparer-vps.sh
```

`DEPLOY_KEY` est la clé publique dont la clé privée ira dans le secret GitHub `VPS_SSH_KEY` ; `ADMIN_KEY` est celle de la personne qui administre le serveur. Le script crée l'utilisateur `deploy`, installe Docker, limite SSH aux clés sur le port choisi, interdit root, ouvre seulement 80, 443 et le port SSH, active Fail2ban et les mises à jour de sécurité.

Vérification : depuis un autre terminal, `ssh -p 2222 deploy@<ip>` fonctionne, et `ssh -p 22 root@<ip>` est refusé. Ne fermer la console qu'après ce test.

## 4. Fichier `.env` de production

Sur le VPS, dans `~/cyrsoftlab`, copier `.env.example` en `.env` et remplir chaque variable marquée « À fournir ». Les secrets se génèrent sur place :

```sh
python3 -c "import secrets; print(secrets.token_urlsafe(64))"   # DJANGO_SECRET_KEY, GLITCHTIP_SECRET_KEY, UMAMI_APP_SECRET, REVALIDATION_SECRET
openssl rand -hex 24                                             # mots de passe des bases
```

`GOOGLE_TOKEN_KEY` est une clé Fernet : `python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` (dans le conteneur api si `cryptography` manque sur le VPS).

Droits du fichier : `chmod 600 .env`.

## 5. Clé de chiffrement des sauvegardes

Les sauvegardes sont chiffrées avec [age](https://github.com/FiloSottile/age). La clé privée ne doit jamais être sur le VPS.

1. Sur l'ordinateur de Dev : `age-keygen -o cyrsoftlab-sauvegardes.key`.
2. Recopier la ligne « public key: age1… » dans `BACKUP_AGE_RECIPIENT`.
3. Garder `cyrsoftlab-sauvegardes.key` hors ligne, en deux exemplaires (par exemple un gestionnaire de mots de passe et une clé USB rangée à part). Sans ce fichier, aucune sauvegarde ne peut être relue.

## 6. GitHub : secrets, variables et environnements

Dans les réglages du dépôt :

- Secrets : `VPS_HOST`, `VPS_USER` (`deploy`), `VPS_PORT` (le port SSH choisi), `VPS_SSH_KEY` (clé privée correspondant à `DEPLOY_KEY`).
- Variables : `SITE_URL` (`https://cyrsoftlab.com`) et `PREPROD_SITE_URL` (`https://preprod.cyrsoftlab.com`). Les anciennes variables `CONTACT_*`, `LEGAL_*`, `PUBLISHER` et `HOST_NAME` ne servent plus et peuvent être supprimées.
- Environnements `production` et `preprod`. Sur `production`, ajouter Dev comme relecteur obligatoire : chaque mise en production attend son accord.

Le dépôt étant public, ne jamais coller une valeur secrète dans une issue, une PR ou un journal d'Actions.

## 7. Premier déploiement

Lancer le workflow « Déploiement » avec la cible `prod` depuis `main`. Il construit les images, les publie sur GitHub Container Registry, copie `infra/` sur le VPS et exécute `infra/deployer.sh prod <sha>`.

Vérifications :

- `https://<domaine>/api/health` répond `200` ;
- le site s'affiche en Jour et en Nuit, le certificat est valide ;
- `docker compose -f docker-compose.prod.yml ps` montre tous les services « healthy » ;
- `https://www.cyrsoftlab.com/reserver` redirige vers `https://cyrsoftlab.com/reserver` ;
- `curl -X POST https://cyrsoftlab.com/interne/revalider` répond 404 (route interne fermée au public).

Sur un serveur partagé, chaque commande `docker compose` de ce guide prend aussi `-f docker-compose.nginx.yml`.

## 8. Comptes de l'équipe

```sh
cd ~/cyrsoftlab/infra
docker compose --env-file ../.env -f docker-compose.prod.yml exec api python manage.py createsuperuser
docker compose --env-file ../.env -f docker-compose.prod.yml exec api python manage.py roles_equipe
```

À la première connexion sur `/admin/`, l'activation de la double authentification est imposée. Les commerciaux sont créés ensuite depuis l'admin et rattachés au groupe Commercial.

Puis, dans l'admin :

- rubrique **Site** : remplir Identité et images, Coordonnées et réseaux, Informations légales, Référencement, Notifications et assistant. La page « À compléter » liste ce qui manque, par ordre d'importance. Chaque enregistrement met le site à jour en quelques secondes ;
- Textes du site : relire les textes d'origine, rédiger les conditions générales si besoin (la page `/conditions-generales` n'est publiée qu'une fois ce texte rempli) ;
- connecter Google Agenda (Réglages), vérifier les horaires et les formats de rendez-vous, et relire les connaissances de l'assistant.

Tant que le contenu n'est pas validé, décocher « Visible dans les moteurs de recherche » (Référencement) : le site demande alors aux moteurs de ne pas l'indexer. La case est cochée par défaut.

## 9. GlitchTip (suivi des erreurs)

L'inscription libre est fermée. Créer le premier compte en ligne de commande :

```sh
docker compose --env-file ../.env -f docker-compose.prod.yml exec glitchtip ./manage.py createsuperuser
```

Sur `https://erreurs.<domaine>` : créer l'organisation, puis un projet « cyrsoftlab » de type Django. Copier son DSN dans `SENTRY_DSN` du `.env` et redéployer. Tant que `SENTRY_DSN` est vide, l'API et le relais d'erreurs du site n'envoient rien.

Vérification : une erreur provoquée en pré-production apparaît dans GlitchTip, sans adresse e-mail ni cookie.

## 10. Supervision

Sur `https://etat.<domaine>`, créer le compte administrateur d'Uptime Kuma dès le premier affichage (la page reste ouverte à tous tant qu'il n'existe pas). Ajouter :

- une sonde HTTP sur `https://<domaine>/` ;
- une sonde HTTP sur `https://<domaine>/api/health` (attendu : 200) ;
- l'alerte d'expiration du certificat ;
- une notification par e-mail vers `TEAM_ALERT_EMAIL`.

Uptime Kuma tourne sur le VPS : il ne signale pas une panne du VPS lui-même. Ajouter une sonde chez un service extérieur gratuit (UptimeRobot ou Better Stack, par exemple) sur `/api/health`.

## 11. Sauvegardes

Le service `sauvegarde` lance `pg_dump` chaque nuit à 2 h 30 UTC, chiffre le fichier et le copie vers le stockage S3, où il est gardé 30 jours. Le déploiement fait aussi une sauvegarde juste avant chaque mise à jour.

Avant l'ouverture, faire un essai complet :

```sh
docker compose --env-file ../.env -f docker-compose.prod.yml exec sauvegarde sauvegarde.sh
```

Puis restaurer ce fichier dans une base de test, avec la clé privée copiée le temps de l'essai :

```sh
docker compose --env-file ../.env -f docker-compose.prod.yml cp cyrsoftlab-sauvegardes.key sauvegarde:/tmp/cle
docker compose --env-file ../.env -f docker-compose.prod.yml exec sauvegarde \
  restauration.sh s3:<compartiment>/postgres/<fichier>.dump.age essai_restauration /tmp/cle
docker compose --env-file ../.env -f docker-compose.prod.yml exec sauvegarde rm /tmp/cle
```

Vérifier quelques comptes et rendez-vous dans `essai_restauration`, puis supprimer cette base. Refaire cet essai une fois par trimestre.

Les images envoyées dans l'admin (logo, favicon, image de partage) sont sauvegardées en même temps, dans `media-<date>.tar.age`. Pour les restaurer dans le volume :

```sh
docker run --rm -v cyrsoftlab_media:/media -v "$PWD":/sauv alpine sh -c \
  "apk add -q age && age --decrypt --identity /sauv/cyrsoftlab-sauvegardes.key /sauv/media-<date>.tar.age | tar -C /media -xf -"
```

## 12. Pré-production

`preprod.<domaine>` est protégée par mot de passe et non indexée. Elle utilise sa propre base et la messagerie de test (aucun e-mail réel n'est envoyé).

1. Choisir un identifiant et un mot de passe, puis calculer l'empreinte : `docker compose -f docker-compose.prod.yml exec caddy caddy hash-password`. Mettre `PREPROD_USER` et `PREPROD_PASSWORD_HASH` dans `.env` ; dans le fichier, doubler chaque `$` de l'empreinte (`$$`).
2. Si PostgreSQL tournait déjà avant que `PREPROD_DB_PASSWORD` soit renseigné, la base n'existe pas encore. La créer à la main :

   ```sh
   docker compose --env-file ../.env -f docker-compose.prod.yml exec postgres psql -U "$POSTGRES_USER" -d postgres \
     -c "CREATE USER preprod WITH PASSWORD '<mot de passe>'" -c "CREATE DATABASE cyrsoftlab_preprod OWNER preprod"
   ```

   Même chose pour GlitchTip (`glitchtip` / `GLITCHTIP_DB_PASSWORD`) si la base de production existait avant le lot 6.
3. Créer `~/cyrsoftlab/.env.preprod` à partir de `.env`, avec `DJANGO_SECRET_KEY` différente, la base `cyrsoftlab_preprod` et `PREPROD_DB_PASSWORD`.
4. Lancer le workflow « Déploiement » avec la cible `preprod` depuis la branche voulue.

## 13. Après l'ouverture

- Surveiller GlitchTip et Uptime Kuma la première semaine.
- Relire les rapports DMARC et passer la politique en `quarantine`.
- Lancer les dix scénarios de l'assistant contre le vrai modèle (`python manage.py scenarios_assistant`), avec l'accord de Dev car ils consomment des jetons.
- Soumettre le domaine à la liste de préchargement HSTS seulement après un mois sans incident sur HTTPS (voir `docs/journal.md`).

## Retour en arrière

`deployer.sh` remet seul la version précédente si les contrôles de santé échouent après une mise à jour. Pour revenir à une version précise : relancer le workflow avec un commit plus ancien, ou sur le VPS `./deployer.sh prod <sha>`. Un retour en arrière ne défait pas les migrations de base : chaque migration doit rester compatible avec la version précédente du code.
