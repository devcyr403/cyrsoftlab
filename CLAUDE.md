# CyrSoftLab — règles du projet

Plateforme vitrine de CyrSoftLab : site immersif « Forge », assistant IA, réservation de rendez-vous et tableau de bord. Langue du projet, du code commenté et des textes : **français**.

## À lire avant de coder

1. `docs/phase-3-architecture.md` : l'architecture validée (stack, modèle de données, sécurité, déploiement, plan en 6 lots).
2. La spécification du lot en cours dans `docs/` (par exemple `docs/lot-1-fondations.md`).
3. `design-system/project/README.md` et `design-system/project/tokens.json` : la charte et les tokens. **Source unique** des couleurs, typographies, espacements et rayons.
4. Références visuelles : `maquettes/project/*.dc.html` (maquettes) et `prototype-3d/index.html` (ouverture 3D).

## Stack (ne pas changer sans accord)

| Partie | Choix |
| --- | --- |
| Site public | Next.js 16 (App Router), React, TypeScript strict, Tailwind CSS, GSAP, React Three Fiber |
| Backend | Django 6.1, Python 3.13, Django Ninja (API), django-allauth (connexion par code, 2FA équipe), admin Django + thème Unfold |
| Tâches de fond | Celery + Celery Beat, Redis |
| Base de données | PostgreSQL 17 |
| E-mails | SMTP de la messagerie pro Hostinger via django-anymail (fournisseur transactionnel possible plus tard) |
| Agenda | API Google Agenda + liens Meet (compte Gmail, OAuth) |
| WhatsApp | liens « wa.me » pour l'instant ; API WhatsApp Business plus tard (compte Meta non vérifié) |
| Infra | Docker Compose, Caddy, GitHub Actions, VPS Hostinger |

## Structure du dépôt

```
apps/web/          Next.js
apps/api/          Django (projet config/, applications dans apps/api/<app>/)
packages/tokens/   génération CSS/Tailwind depuis design-system/project/tokens.json
infra/             docker-compose.*.yml, Caddyfile, scripts
docs/              architecture, spécifications de lots
design-system/     design system (synchronisé avec Claude Design) — ne pas modifier à la main
maquettes/         maquettes Claude Design — référence, ne pas modifier
prototype-3d/      prototype de l'ouverture — référence, ne pas modifier
```

## Règles

- **Méthode** : un lot à la fois, sur une branche `lot-N/<nom>`, petits commits clairs en français. Pas de fusion dans `main` sans validation de Dev.
- **Design** : jamais de couleur, police ou rayon en dur dans les composants ; uniquement les variables générées depuis `tokens.json`. Les deux modes Jour et Nuit doivent fonctionner partout.
- **Contenus** : aucun client, témoignage, chiffre ou résultat inventé. Les exemples portent l'étiquette [DÉMO].
- **Accessibilité** : WCAG 2.2 AA, contrastes des tokens respectés, navigation clavier, `prefers-reduced-motion` respecté (aucun déplacement animé).
- **Performance** : 3D et animations lourdes chargées à la demande ; version légère sur appareils modestes.
- **Sécurité** : aucun secret dans le dépôt. Toute configuration passe par des variables d'environnement documentées dans les `.env.example`. Valeurs inconnues (domaine, clés API, SMTP) = variables vides avec un commentaire `# À fournir`.
- **Dates** : stockées en UTC, affichées dans le fuseau de l'utilisateur.
- **Tests** : chaque fonctionnalité backend a ses tests (pytest-django) ; le front a au minimum lint + typecheck + build en CI.
- **En fin de session** : mettre à jour `docs/journal.md` (ce qui est fait, comment lancer, ce qui reste) et pousser la branche.
