# CyrSoftLab — Phase 3 : architecture technique

Dec 14, 2026 · @dev

## Résumé

Recommandation : un site Next.js pour le public, une API Django pour la logique métier, PostgreSQL pour les données, le tout en conteneurs Docker sur le VPS Hostinger.

- **Site vitrine (Next.js 16, TypeScript, Tailwind, GSAP, React Three Fiber)** : pages pré-rendues pour la vitesse et le référencement, 3D chargée après le premier affichage.
- **API et tableau de bord (Django 6.1)** : code par e-mail, réservations, assistant IA, notifications, rappels automatiques. Le tableau de bord s'appuie sur l'admin Django avec le thème Unfold, habillé aux couleurs Forge.
- **Données** : PostgreSQL, Redis pour les files d'attente, le cache et la limitation des tentatives.
- **Services externes** : votre messagerie pro pour les e-mails, l'API WhatsApp Business (après vérification du compte Meta), un modèle de langage pour l'assistant, Google Agenda pour les disponibilités et les liens de visio.
- **Déploiement** : Docker Compose derrière Caddy (HTTPS automatique), images construites par GitHub Actions, sauvegardes quotidiennes hors du VPS.

Ce choix s'appuie sur ce que l'équipe maîtrise déjà (Python, Django, React) et garde un seul langage par rôle. Dix questions restent à trancher avant de coder ; elles sont listées à la fin.

## Vue d'ensemble

*Diagram: Tout passe par Caddy, puis le site Next.js ou l’API Django (architecture · 8 conteneurs sur le VPS, 5 services externes)*

Le visiteur et l'équipe passent par Caddy. Le site Next.js appelle l'API Django, qui confie les envois et les rappels à Celery. Seuls l'API et Celery parlent aux services externes ; GitHub Actions déploie le tout à chaque push.

## Choix technologiques

Chaque brique est choisie pour un rôle précis ; les versions sont les dernières stables à la date du document.

| Rôle | Choix | Pourquoi | Écarté |
| --- | --- | --- | --- |
| Site public | [Next.js 16](https://nextjs.org/blog/next-16-3.md) (App Router), React, TypeScript | Pages pré-rendues : rapides en bas débit et bien référencées. Écosystème 3D et animation le plus riche. | Gabarits Django côté serveur : moins adaptés à la 3D et aux transitions entre pages. |
| Style | Tailwind CSS, variables générées depuis `tokens.json` du design system | Une seule source pour les couleurs et les modes Jour/Nuit. | CSS écrit à la main : dérive vite du design system. |
| Animation | GSAP + ScrollTrigger, Lenis pour le défilement doux | Contrôle fin des animations au défilement, gratuit pour un usage commercial. | Framer Motion seul : moins précis pour les scènes liées au défilement. |
| 3D | React Three Fiber + drei, modèles glTF compressés (Draco/Meshopt) | Reprend le prototype three.js en composants React, chargés à la demande. | Spline : poids et dépendance à un service. |
| API et logique | [Django 6.1](https://www.djangoproject.com/download/) sur Python 3.13, API avec Django Ninja, servie par Gunicorn + Uvicorn | Le backend de l'équipe ; ORM solide, migrations, sécurité par défaut, typage des échanges avec le site. | Tout en Next.js : logique métier et tâches planifiées plus fragiles côté Node. |
| Connexion | django-allauth (connexion par code, double authentification pour l'équipe) | Code à usage unique et 2FA déjà éprouvés, plutôt qu'écrits de zéro. | Authentification maison : plus de risques pour le même résultat. |
| Tableau de bord | Admin Django avec le thème [Unfold](https://pypi.org/project/django-unfold) habillé aux couleurs Forge, plus des vues sur mesure (calendrier, statistiques) | Listes, formulaires, filtres et rôles prêts ; des semaines de développement en moins. | Tableau de bord entièrement sur mesure en Next.js : plus long pour un résultat équivalent. |
| Base de données | PostgreSQL 17 | Contraintes fortes (pas de double réservation), recherche plein texte, JSON. | MySQL : correct, mais moins de garde-fous pour les créneaux. |
| Tâches de fond | Celery + Redis, Celery Beat pour les tâches planifiées | Rappels, envois d'e-mails et de WhatsApp en arrière-plan avec nouvelles tentatives. | Tâches lancées dans la requête : lentes et perdues en cas d'erreur. |
| Assistant IA | SDK Python du fournisseur de modèle de langage, avec appels d'outils | Réponses guidées par des outils (créneaux libres, fiche prospect) plutôt que du texte libre. | Modèle hébergé sur le VPS : trop lourd pour le serveur et moins fiable. |
| E-mails | Messagerie pro (SMTP) au lancement, fournisseur transactionnel (Brevo, Postmark ou SES) si besoin, via django-anymail | Délivrabilité : codes et confirmations qui n'arrivent pas en indésirables. | Serveur SMTP sur le VPS : mauvaise réputation d'envoi. |
| WhatsApp | Liens « wa.me » au lancement ; API WhatsApp Business (Cloud API de Meta) après vérification du compte Meta Business | Rappels et confirmations par modèles validés ; liens « wa.me » pour l'équipe. | Passerelles non officielles : risque de blocage du numéro. |
| Agenda et visio | Google Agenda (API) avec liens Google Meet | Les créneaux tiennent compte du vrai agenda de l'équipe ; lien de visio créé à la réservation. | Jitsi auto-hébergé : à garder en solution de secours. |
| Mesure d'audience | Umami auto-hébergé + événements du parcours en base | Sans cookie publicitaire, données gardées sur le serveur. | Google Analytics : bandeau de consentement et données hors de votre contrôle. |

Le dépôt devient un monorepo : `apps/web` (Next.js), `apps/api` (Django + Unfold), `packages/tokens` (design system), `infra/` (Docker, Caddy), `docs/`.

## Modèle de données

Quatorze tables couvrent le parcours complet, du premier clic au suivi commercial. Toutes les dates sont stockées en UTC et affichées dans le fuseau du visiteur ou de l'équipe.

| Table | Contenu | Points clés |
| --- | --- | --- |
| `users` | Visiteurs devenus comptes (e-mail, nom, téléphone, entreprise) | Créé à la validation du code ; aucun mot de passe. |
| `login_codes` | Codes à 6 chiffres en attente | Code haché, expiration 10 min, 5 essais au plus, usage unique. |
| `staff` | Membres de l'équipe CyrSoftLab | Mot de passe + double authentification, rôles (admin, commercial). |
| `leads` | Fiche prospect : besoin, secteur, budget indicatif, source | Reliée au compte, au plan de l'établi et aux conversations. |
| `plans` | Sélection faite dans l'établi (secteur, outils) | Jointe automatiquement à la réservation. |
| `conversations`, `messages` | Échanges avec l'assistant | Résumé généré pour l'équipe ; durée de conservation limitée. |
| `availability_rules` | Disponibilités récurrentes (jours, heures, formats) | Par membre de l'équipe et par format de rendez-vous. |
| `availability_exceptions` | Congés, jours fériés, créneaux bloqués | Prioritaires sur les règles. |
| `appointments` | Rendez-vous : format, début, fin, statut, lien de visio | Contrainte d'exclusion PostgreSQL : deux rendez-vous ne peuvent pas se chevaucher pour une même personne. |
| `notifications_log` | E-mails et WhatsApp envoyés (type, statut, date) | Sert aux rappels et au suivi des échecs d'envoi. |
| `notes`, `activities` | Notes internes et historique des échanges | Visibles par l'équipe seulement. |
| `events` | Étapes du parcours (visite, établi, assistant, réservation) | Alimente le taux de conversion du tableau de bord, sans donnée personnelle. |

Statuts d'un rendez-vous : demandé, confirmé, reporté, annulé, honoré, absent.

## Connexion, réservation, assistant et notifications

### Connexion par code

- Le visiteur saisit son e-mail. L'API (django-allauth, connexion par code) envoie un code à 6 chiffres, valable 10 minutes, et ne dit jamais si l'adresse existe déjà.
- 5 essais par code, 3 envois par adresse et par heure, limites aussi par adresse IP.
- Code validé : le compte est créé s'il n'existe pas, puis une session sécurisée (cookie `HttpOnly`, `Secure`, `SameSite=Lax`) est ouverte. Pas de mot de passe côté visiteur.
- Option prévue : recevoir le code par WhatsApp (modèle d'authentification Meta).

### Réservation

1. Le serveur calcule les créneaux libres à partir des règles de disponibilité, des exceptions, des rendez-vous existants et des plages occupées dans Google Agenda.
2. Le créneau choisi est verrouillé quelques minutes pendant la confirmation ; la contrainte d'exclusion de la base empêche tout doublon, même en cas de clics simultanés.
3. À la confirmation : événement Google Agenda, lien Google Meet pour une visio, e-mail avec fichier `.ics`, message WhatsApp si le visiteur l'a accepté.
4. Modifier ou annuler passe par un lien signé dans l'e-mail ou par l'espace du visiteur, jusqu'à une limite fixée par l'équipe.
5. Rencontre physique : le rendez-vous reste « demandé » tant que l'équipe ne l'a pas confirmé.

### Assistant IA

- Il appelle le modèle de langage via le SDK Python du fournisseur, avec des **outils** plutôt que du texte libre : présenter un service, lire les créneaux libres, créer ou compléter une fiche prospect, proposer la réservation.
- Ses connaissances viennent d'une base validée par l'équipe (services, méthode, FAQ). Il ne promet ni prix ni délai qui n'y figure pas.
- Il se présente comme un assistant et propose toujours de parler à un humain.
- À la fin, un résumé est enregistré sur la fiche prospect et envoyé à l'équipe.
- Garde-fous : limite de messages par session, filtrage des tentatives de détournement, aucune donnée sensible demandée.

### Notifications et rappels

- Celery Beat déclenche les rappels (par exemple la veille et une heure avant ; délais à fixer par l'équipe).
- Chaque envoi passe par une tâche Celery avec nouvelles tentatives et figure dans `notifications_log`.
- L'équipe est prévenue de chaque nouvelle réservation, annulation et nouveau prospect.
- Côté WhatsApp, Meta [facture chaque modèle délivré](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md) ; un modèle « utilitaire » envoyé pendant une conversation ouverte avec le client est gratuit. Les rappels WhatsApp seront donc des modèles utilitaires, sans contenu publicitaire, activés après la vérification du compte Meta Business ; d'ici là, les rappels partent par e-mail.

## Performance, 3D, accessibilité et référencement

Le texte et les boutons s'affichent d'abord ; la 3D arrive ensuite, seulement si l'appareil la supporte.

| Objectif | Cible | Comment |
| --- | --- | --- |
| Premier affichage utile (LCP) sur mobile milieu de gamme en 4G | < 2,5 s | Pages pré-rendues, polices sous-ensemblées en local, images AVIF/WebP. |
| JavaScript chargé au départ | < 170 Ko compressés | 3D, GSAP et assistant chargés à la demande. |
| Scène 3D de l'ouverture | < 1,5 Mo, 60 images/s sur ordinateur | Modèles glTF compressés, une seule lumière d'environnement, pause hors écran. |
| Stabilité de mise en page (CLS) | < 0,1 | Emplacements réservés pour le téléphone 3D et les images. |
| Accessibilité | WCAG 2.2 niveau AA | Contrastes vérifiés dans les deux modes, clavier, lecteurs d'écran, cibles de 44 px. |

- **Version légère automatique** sur appareil modeste, mode économie de données ou navigateur sans WebGL, comme dans le prototype.
- **Réduction des animations** respectée partout : aucune animation de déplacement, la 3D devient une image fixe.
- **Référencement** : une page par solution métier, métadonnées et données structurées (Organization, Service, FAQ), plan du site, URL en français. Le contenu reste lisible sans JavaScript.
- **Mesure continue** : Lighthouse dans l'intégration continue ; une baisse sous les cibles bloque le déploiement.

## Sécurité et données personnelles

La plateforme collecte peu de données et les protège à chaque étape ; la conformité à la loi togolaise est à confirmer avec un juriste avant la mise en ligne.

### Sécurité

- HTTPS partout (certificats automatiques via Caddy), HSTS, politique de sécurité du contenu (CSP) stricte.
- Codes de connexion hachés, limités en essais et en envois ; sessions par cookies sécurisés, protection CSRF.
- Tableau de bord réservé à l'équipe : mot de passe fort, double authentification obligatoire, rôles, journal des actions.
- Validation de toutes les entrées côté serveur ; requêtes préparées ; fichiers envoyés vérifiés.
- Secrets (clés API, mots de passe de base) hors du dépôt, injectés au déploiement.
- Pare-feu du VPS : seuls les ports 80, 443 et SSH (par clé, port déplacé) sont ouverts ; Fail2ban sur SSH.
- Dépendances surveillées (Dependabot) ; mises à jour de sécurité appliquées chaque mois.

### Données personnelles

- Au Togo, la [loi n° 2019-014 du 29 octobre 2019](https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=114053) encadre la collecte et le traitement des données personnelles. Elle confie le contrôle à l'IPDCP, qui délivre un récépissé avant la mise en œuvre d'un traitement, [selon cette analyse de la loi](https://droitmediasfinance.com/index.php/actualites/droit-tech-fintech/54-togo-que-dit-la-loi-relative-a-la-protection-des-donnees-a-caractere-personnel).
- L'IPDCP [souhaite obliger les opérateurs du numérique à stocker les données des utilisateurs](https://fr.allafrica.com/stories/202601310167.html) : la localisation du VPS est donc à vérifier (question 3).
- Minimisation : e-mail obligatoire ; nom, téléphone et entreprise seulement s'ils servent au rendez-vous.
- Information claire au moment de la collecte, politique de confidentialité, consentement séparé pour les messages WhatsApp.
- Durées de conservation : conversations de l'assistant 12 mois, prospects sans suite 24 mois, puis suppression automatique (durées à valider).
- Droits d'accès, de rectification et de suppression : demande depuis l'espace du visiteur, traitée depuis le tableau de bord.
- Sous-traitants (e-mails, WhatsApp, modèle de langage, Google) listés dans la politique de confidentialité ; aucune donnée de prospect utilisée pour entraîner un modèle.

## Déploiement sur le VPS

Tout tourne dans des conteneurs Docker Compose sur le VPS Hostinger ; un déploiement se fait d'un `git push` sur `main`, sans intervention manuelle sur le serveur.

| Conteneur | Rôle | Mémoire indicative |
| --- | --- | --- |
| `caddy` | Entrée HTTPS, certificats automatiques, compression, en-têtes de sécurité | 50 Mo |
| `web` | Site Next.js | 300–500 Mo |
| `api` | Django (Gunicorn + Uvicorn) + admin Unfold | 300–500 Mo |
| `worker` | Celery : e-mails, WhatsApp, résumés IA | 200 Mo |
| `scheduler` | Celery Beat : rappels, purge des données expirées, sauvegardes | 100 Mo |
| `postgres` | Base de données | 500 Mo – 1 Go |
| `redis` | Files, cache, limites | 100 Mo |
| `umami` | Mesure d'audience | 200 Mo |

Total autour de 2 à 3 Go en charge normale : un VPS de 2 vCPU et 8 Go de RAM laisse une marge confortable, y compris pour d'autres projets.

### Chaîne de déploiement

1. Un push sur `main` lance GitHub Actions : tests, analyse statique, Lighthouse.
2. Les images Docker sont construites et poussées sur GitHub Container Registry.
3. Le workflow se connecte au VPS par SSH (clé dédiée), tire les images, applique les migrations et redémarre sans coupure.
4. Un échec de vérification de santé remet automatiquement la version précédente.

Un environnement de pré-production (`preprod.` + domaine) reçoit chaque branche de fonctionnalité avant la fusion.

### Sauvegardes et supervision

- Base de données : sauvegarde chaque nuit, chiffrée, copiée hors du VPS (stockage compatible S3), gardée 30 jours ; restauration testée chaque mois.
- Fichiers envoyés et configuration : sauvegarde quotidienne au même endroit.
- Disponibilité : Uptime Kuma surveille le site, l'API et le certificat ; alerte par e-mail et WhatsApp.
- Erreurs applicatives : Sentry (ou GlitchTip auto-hébergé) côté site et API.
- Journaux : rotation automatique, conservés 14 jours.

## Plan de développement

Six lots, chacun livré en pré-production et validé par toi avant le suivant ; les durées seront chiffrées une fois les questions tranchées.

1. **Fondations** : monorepo, Docker, Caddy, intégration continue, pré-production en ligne, design system converti en tokens Tailwind.
   - Validation : une page « Bonjour » servie en HTTPS sur le VPS, déployée par un push.
2. **Site vitrine** : ouverture (3D et version légère), établi, solutions, méthode, IA, prototypes, conclusion, pages légales, modes Jour/Nuit.
   - Validation : cibles de performance et d'accessibilité atteintes sur mobile.
3. **Comptes et réservation** : code par e-mail, disponibilités, créneaux, Google Agenda et Meet, confirmation, modification, annulation.
   - Validation : une réservation de bout en bout avec e-mail et invitation reçus.
4. **Tableau de bord** : rendez-vous, calendrier, disponibilités, prospects, notes, contact e-mail/WhatsApp/appel, statistiques.
   - Validation : l'équipe gère une semaine de rendez-vous de test.
5. **Assistant et notifications** : assistant IA avec outils, résumés, rappels par e-mail ; rappels WhatsApp dès que le compte Meta Business est vérifié.
   - Validation : dix scénarios de conversation réussis, rappels reçus aux bons moments.
6. **Tests, sécurité et lancement** : tests de bout en bout, audit de sécurité, tests multi-appareils, sauvegardes, supervision, mise en ligne sur le domaine.
   - Validation : liste de contrôle de lancement complète.

## Questions à trancher

Ces dix réponses fixent la configuration et permettent de chiffrer les lots.

1. **VPS** : nombre de vCPU, mémoire, disque et système installé ? D'autres projets tournent-ils dessus ? Lisible directement une fois le connecteur Hostinger branché.
2. **Domaine** : quel nom de domaine, et chez quel registraire sont gérés les DNS ?
3. **Localisation des données** : dans quel centre de données Hostinger se trouve le VPS (lisible via le connecteur Hostinger), et CyrSoftLab est-elle établie au Togo ? À vérifier au regard des exigences de l'IPDCP.
4. **E-mails** — décidé : l'expéditeur est votre adresse mail pro, hébergée chez Hostinger. Au lancement, envoi par le serveur SMTP de Hostinger, avec SPF, DKIM et DMARC configurés sur le domaine. Le plafond d'envoi quotidien de votre offre Hostinger est à vérifier ; s'il devient limitant, les envois automatiques passent par un fournisseur transactionnel, avec la même adresse d'expéditeur. Reste à préciser : quelle adresse sert d'expéditeur ?
5. **WhatsApp** — décidé : pas encore de compte Meta Business vérifié. Au lancement, confirmations et rappels par e-mail, et liens « wa.me » pour écrire sur WhatsApp. L'API WhatsApp Business arrive après la vérification du compte Meta Business, à lancer dès maintenant avec les documents de l'entreprise.
6. **Agenda** — décidé : un compte Gmail gère les agendas et Meet. La plateforme s'y connecte par l'API Google Agenda pour lire les plages occupées et créer chaque rendez-vous avec son lien Meet. L'application Google (OAuth) doit être publiée en production, et non laissée en mode test, sinon l'autorisation expire au bout de 7 jours.
7. **Assistant** : quel fournisseur de modèle de langage, et quel budget mensuel maximal ?
8. **Langues** : français seulement, ou anglais aussi dès le lancement ?
9. **Rendez-vous** : combien de personnes reçoivent des rendez-vous, quelle durée par format, jusqu'à quand peut-on annuler, à quels moments envoyer les rappels ?
10. **Mentions légales** : raison sociale, adresse, e-mail, numéros WhatsApp et téléphone à afficher.

## Sources

- [Next.js 16.3](https://nextjs.org/blog/next-16-3.md)
- [Django — téléchargement et version actuelle](https://www.djangoproject.com/download/)
- [Unfold, thème pour l'admin Django](https://pypi.org/project/django-unfold)
- [Tarification de la plateforme WhatsApp Business](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md)
- [Loi n° 2019-014 relative à la protection des données à caractère personnel (NATLEX)](https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=114053)
- [Togo : que dit la loi relative à la protection des données à caractère personnel ?](https://droitmediasfinance.com/index.php/actualites/droit-tech-fintech/54-togo-que-dit-la-loi-relative-a-la-protection-des-donnees-a-caractere-personnel)
- [Togo : données numériques, l'État impose de nouvelles exigences aux opérateurs](https://fr.allafrica.com/stories/202601310167.html)
