# Lot 6 : tests, sécurité et lancement

Objectif : une plateforme prête à être mise en ligne sur le domaine. Ce lot ajoute les droits des visiteurs sur leurs données, durcit la sécurité, prépare sauvegardes, supervision et déploiement sans coupure, et élargit les tests à plusieurs navigateurs. La mise en ligne elle-même attend le domaine, l'accès au VPS et les identifiants listés à la fin de `docs/lancement.md`.

Branche : `lot-6/lancement`, partie de `lot-5/assistant`.

## Décisions prises avec Dev (15 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Suivi des erreurs | GlitchTip hébergé sur le VPS (compatible avec le SDK Sentry). Désactivé tant que `SENTRY_DSN` est vide. |
| Sauvegardes | Copie chiffrée vers un stockage compatible S3, à fournir (Backblaze B2 ou Cloudflare R2 conseillés). |
| Disponibilité | Uptime Kuma sur le VPS, complété par un service extérieur gratuit pour détecter une panne du VPS lui-même. |
| Sans domaine ni VPS | Tout est préparé et testé en local et en CI ; seule la mise en ligne attend. |

## 1. Sécurité

- `manage.py check --deploy` sans avertissement avec les réglages de production.
- En-têtes Caddy relus (HSTS, CSP, permissions) ; audit des dépendances Python et JavaScript en CI ; Dependabot.
- Journal des actions de l'équipe, consultable par l'administrateur dans l'admin.
- Revue de sécurité de la branche et correction des points trouvés.

## 2. Données personnelles

- Depuis `/mon-espace` : téléchargement de ses données (fichier JSON) et demande de suppression du compte.
- Les demandes de suppression sont traitées dans l'admin par l'administrateur ; la suppression retire compte, prospects, rendez-vous passés, conversations liées et journaux d'envoi nominatifs.
- Prospects sans suite (perdus ou sans activité) supprimés après 24 mois.
- Politique de confidentialité : sous-traitants (Anthropic, Google, Hostinger, stockage des sauvegardes) et durées de conservation. Toujours à faire valider par un juriste.

## 3. Déploiement

- Migrations appliquées une fois par déploiement, contrôle de santé, retour automatique à la version précédente en cas d'échec.
- Pré-production `preprod.<domaine>`, déployée à la main depuis une branche.
- Script de préparation du VPS : utilisateur de déploiement, SSH par clé sur un port déplacé, pare-feu (80, 443, SSH), Fail2ban, mises à jour automatiques de sécurité.

## 4. Sauvegardes et supervision

- `pg_dump` chaque nuit, chiffré, copié vers le stockage S3 et gardé 30 jours ; script de restauration testé en CI sur une base vide.
- Uptime Kuma (site, API, certificat) et GlitchTip (erreurs du site et de l'API).
- Journaux des conteneurs limités en taille : 5 fichiers de 10 Mo par service.

## 5. Tests

- Playwright sur Chromium, Firefox et WebKit, plus une tablette, en plus de l'ordinateur et du mobile.
- Lighthouse sur toutes les pages publiques.
- pytest pour l'export, la suppression, la purge des prospects, le journal des actions et la sauvegarde.

## Critères de validation

- [ ] Un visiteur télécharge ses données et demande la suppression de son compte ; l'administrateur la traite.
- [ ] Une sauvegarde est restaurée sur une base vide (CI) et le site démarre dessus.
- [ ] `check --deploy`, audits de dépendances, `make test`, `make lint`, `make e2e` et la CI passent.
- [ ] Liste de contrôle de lancement (`docs/lancement.md`) complète ; mise en ligne faite avec Dev.
