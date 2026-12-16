# À renseigner avant le lancement de cyrsoftlab.com

État au 16 décembre 2026, branche `lot-7/administration`. Chaque ligne dit où l'information se saisit. Rien de ce qui est secret ne va dans le dépôt ni dans l'admin : les secrets vont dans le fichier `.env` du serveur (droits 600) ou dans les secrets GitHub.

Une fois le site déployé, la page de l'admin **Site > À compléter** refait ce contrôle en direct pour les parties 4 et 5 et pour une partie de la 3.

## 1. Serveur (avant toute installation)

- [ ] Accès SSH au serveur 189.105.37.90 pour la personne qui installe. Ma tentative avec `ssh dev@189.105.37.90` a été refusée (`Permission denied (publickey)`) : ajouter la clé publique voulue dans `~dev/.ssh/authorized_keys`, ou faire les étapes depuis la console Hostinger.
- [ ] Résultat de `sudo sh infra/inspecter-serveur.sh > inspection.txt`, relu avec Dev. Il décide du montage : derrière le nginx existant (cas attendu) ou Caddy seul.
- [ ] Accord de Dev pour installer Docker si le serveur ne l'a pas, et pour ajouter le fichier nginx `infra/nginx/cyrsoftlab.conf`.
- [ ] Espace disque libre (15 Go au moins) et port 8080 libre sur 127.0.0.1, d'après l'inspection.

## 2. DNS et messagerie (hPanel Hostinger)

- [ ] Enregistrements A vers 189.105.37.90 pour `stats`, `erreurs`, `etat` et `preprod` (absents au 16 décembre). Le domaine et `www` pointent déjà vers le serveur.
- [ ] DKIM de la messagerie activé et publié (aucun trouvé au 16 décembre).
- [ ] Adresse de rapport DMARC (`rua=`), puis passage en `p=quarantine` deux semaines après l'ouverture.
- [ ] Plafond d'envoi quotidien de l'offre de messagerie : à confirmer auprès de Hostinger.
- [ ] Renouvellement du domaine : il expire le 19 novembre 2027 ; activer le renouvellement automatique.

## 3. Fichier `.env` du serveur

Modèle : `.env.example` à la racine du dépôt.

À générer sur le serveur (aucune information à fournir) : `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, `UMAMI_DB_PASSWORD`, `UMAMI_APP_SECRET`, `GLITCHTIP_DB_PASSWORD`, `GLITCHTIP_SECRET_KEY`, `REVALIDATION_SECRET`, `GOOGLE_TOKEN_KEY`, `PREPROD_DB_PASSWORD`. Les commandes sont dans `docs/lancement.md`, étape 4.

À fournir :

| Variable | Valeur attendue | Obligatoire |
| --- | --- | --- |
| `DOMAIN` | `cyrsoftlab.com` | oui |
| `ACME_EMAIL` | adresse qui reçoit les avis Let's Encrypt ; inutile derrière nginx | montage Caddy seul |
| `DJANGO_ALLOWED_HOSTS` | `cyrsoftlab.com,api,localhost,127.0.0.1` | oui |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://cyrsoftlab.com` | oui |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | boîte d'envoi de la messagerie pro Hostinger | oui |
| `DEFAULT_FROM_EMAIL` | par exemple `CyrSoftLab <ne-pas-repondre@cyrsoftlab.com>` (adresse à créer) | oui |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | identifiants OAuth du projet Google Cloud, avec l'adresse de retour autorisée `https://cyrsoftlab.com/agenda/google/retour` | oui pour Meet et l'agenda |
| `GOOGLE_CALENDAR_ID` | vide pour l'agenda principal du compte connecté | non |
| `LLM_API_KEY` | clé de l'API Anthropic ; vide, l'assistant reste en mode guidé | recommandé |
| `SENTRY_DSN` | DSN du projet créé dans GlitchTip après le premier déploiement | recommandé |
| `BACKUP_AGE_RECIPIENT` | clé publique age (`age1…`) ; la clé privée reste hors du serveur | oui |
| `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` | stockage S3 externe (Backblaze B2 ou Cloudflare R2, compte à ouvrir) | oui pour des copies hors du serveur |
| `SITE_SCHEME`, `PROXIES_DE_CONFIANCE` | `http` et `172.16.0.0/12` derrière le nginx existant ; valeurs par défaut sinon | selon le montage |
| `PREPROD_USER`, `PREPROD_PASSWORD_HASH` | identifiant et empreinte bcrypt du mot de passe de la pré-production | si pré-production |
| `GLITCHTIP_EMAIL_URL` | SMTP pour les alertes de GlitchTip ; vide, elles restent dans les journaux | non |

Valeurs de secours, à laisser vides si l'admin est rempli : `TEAM_ALERT_EMAIL`, `CONTACT_WHATSAPP`, `LLM_BUDGET_MENSUEL`.

## 4. GitHub (réglages du dépôt)

- [ ] Secrets : `VPS_HOST` (189.105.37.90), `VPS_USER`, `VPS_PORT`, `VPS_SSH_KEY` (clé privée d'une clé de déploiement dédiée).
- [ ] Variables : `SITE_URL` = `https://cyrsoftlab.com`, `PREPROD_SITE_URL` = `https://preprod.cyrsoftlab.com`.
- [ ] Environnement `production` avec Dev comme relecteur obligatoire.
- [ ] Supprimer les anciennes variables `CONTACT_*`, `LEGAL_*`, `PUBLISHER` et `HOST_NAME` si elles existent : elles ne servent plus.

## 5. Admin, rubrique Site (après le premier déploiement)

Obligatoire avant l'ouverture :

- [ ] Identité : nom affiché (prérempli « CyrSoftLab », à confirmer).
- [ ] Coordonnées : adresse e-mail de contact.
- [ ] Informations légales : raison sociale, forme juridique, siège social, numéro RCCM, directeur ou directrice de la publication, hébergeur (nom et adresse ; Hostinger International Ltd, à confirmer sur le contrat).
- [ ] Référencement : décider si le site est visible des moteurs dès l'ouverture (case cochée par défaut).

Recommandé :

- [ ] Identité : logo (PNG, WebP ou JPEG, 120 × 32 px au moins, 500 Ko au plus), favicon (PNG carré, 48 px au moins), image de partage (1200 × 630 px, 1 Mo au plus), slogan.
- [ ] Coordonnées : numéro WhatsApp (format international), téléphone, ville, adresse, horaires d'ouverture affichés.
- [ ] Réseaux sociaux : au moins un lien (Facebook, Instagram, LinkedIn, TikTok, YouTube, X). Un TXT de vérification Facebook existe déjà dans le DNS : une page Facebook semble prévue.
- [ ] Informations légales : identifiant fiscal (NIF), capital social si la forme juridique en a un.
- [ ] Référencement : codes de vérification Google Search Console et Bing Webmaster Tools.
- [ ] Notifications et assistant : adresse qui reçoit les alertes de l'équipe, plafond mensuel de dépense de l'assistant en dollars.

## 6. Textes et pages légales

- [ ] Relire les textes d'origine (Site > Textes du site, filtrés par page). Ils viennent des maquettes ; aucun chiffre, client ni témoignage n'y a été inventé.
- [ ] Mentions légales et politique de confidentialité : relecture par un juriste. La politique porte l'avertissement « Projet à faire valider par un juriste », à vider une fois validée.
- [ ] Conditions générales : texte à rédiger (ou à faire rédiger) si l'activité en demande. La page `/conditions-generales` et son lien dans le pied de page n'apparaissent qu'une fois ce texte rempli.
- [ ] La politique cite les prestataires Hostinger, Google et Anthropic et un stockage de sauvegardes « hors du serveur » : nommer ce prestataire une fois choisi.

## 7. Réglages déjà administrables, à vérifier

- [ ] Réservation : horaires, exceptions (jours fériés), formats de rendez-vous, délais.
- [ ] Google Agenda connecté depuis l'admin (Réglages), une fois `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` en place.
- [ ] Connaissances de l'assistant relues.
- [ ] Comptes de l'équipe : un administrateur (2FA imposée à la première connexion), puis les commerciaux.

## 8. Après le premier déploiement

- [ ] Compte administrateur d'Uptime Kuma créé dès le premier affichage de `etat.cyrsoftlab.com`, puis les sondes (liste dans `docs/lancement.md`, étape 10).
- [ ] Compte administrateur de GlitchTip et projet « cyrsoftlab » ; DSN copié dans `SENTRY_DSN`.
- [ ] Sonde externe gratuite sur `https://cyrsoftlab.com/api/health`.
- [ ] Essai complet de sauvegarde et de restauration (bases et images).

## Hors du périmètre de l'admin

Ces éléments restent dans le code ; un changement passe par un développeur :

- la structure des pages (nombre de cartes, d'étapes, de métiers dans l'atelier) : les textes se modifient, pas le nombre d'éléments ;
- les messages du parcours de réservation, du panneau de l'assistant et de l'espace visiteur ;
- le nom de la marque dans les consignes de l'assistant et dans les modèles d'e-mails ;
- boutique, paiement et livraison : écartés le 16 décembre, le site ne vend rien en ligne.
