# Lot 3 : comptes et réservation

Objectif : un visiteur crée son compte avec un code reçu par e-mail, choisit un format et un créneau libre, et reçoit une confirmation avec invitation. Il peut ensuite modifier ou annuler son rendez-vous. Le tableau de bord de l'équipe (lot 4), les rappels et l'assistant (lot 5) restent hors périmètre.

Branche : `lot-3/reservation`, partie de `lot-2/site-vitrine` (à rebaser sur `main` après validation des lots 1 et 2).

Références : `docs/phase-3-architecture.md` (modèle de données, réservation, sécurité), `maquettes/project/Reservation.dc.html` (parcours et textes).

## Décisions prises avec Dev (15 décembre 2026)

Valeurs de départ, toutes modifiables dans l'admin :

| Réglage | Valeur |
| --- | --- |
| Personnes qui reçoivent des rendez-vous | Une au départ ; le modèle en accepte plusieurs. |
| Visioconférence, appel WhatsApp, appel téléphonique | 30 minutes. |
| Rencontre | 60 minutes, « demandée » jusqu'à confirmation par l'équipe. |
| Horaires | Du lundi au vendredi, 9 h à 12 h et 14 h à 17 h, heure de Lomé. |
| Délai minimal avant un rendez-vous | 4 heures. |
| Période réservable | 21 jours. |
| Modification ou annulation par le visiteur | Jusqu'à 12 heures avant. |
| Rappels | Lot 5. |

Sans compte Meta vérifié, l'option « code par WhatsApp » de la maquette reste masquée.

## 1. Données (API Django)

- `booking` : `MeetingFormat` (code, nom, durée, actif, confirmation requise), `AvailabilityRule` (membre de l'équipe, jour, début, fin, formats), `AvailabilityException` (membre, début, fin, motif), `Appointment` (visiteur, membre, format, début, fin, statut, projet, téléphone, lien Meet, identifiant d'événement Google).
- Contrainte d'exclusion PostgreSQL (`btree_gist`) : deux rendez-vous actifs (demandé, confirmé, reporté) ne se chevauchent jamais pour un même membre.
- `leads` : `Plan` (métier, outils choisis dans l'établi), `Lead` (visiteur, besoin, source, plan).
- `notifications` : `NotificationLog` (type, destinataire, statut, erreur, date).
- Dates en UTC ; horaires des règles exprimés dans le fuseau du membre (Africa/Lome par défaut).

## 2. Créneaux et réservation

- Créneaux libres = règles du jour, moins les exceptions, les rendez-vous actifs, les plages occupées dans Google Agenda et un blocage temporaire, en respectant le délai minimal et la période réservable. Pas de 30 minutes.
- Le créneau choisi est bloqué 5 minutes pendant la confirmation (table des blocages, écrite sous verrou du membre de l'équipe). La contrainte d'exclusion tranche en dernier recours.
- Statuts : demandé, confirmé, reporté, annulé, honoré, absent. Visio et appels sont confirmés tout de suite ; la rencontre reste « demandée ».

## 3. Google Agenda et Meet

- L'équipe connecte le compte Gmail depuis l'admin (OAuth, accès hors connexion). Le jeton de renouvellement est chiffré en base avec une clé fournie par l'environnement.
- À la confirmation : événement dans l'agenda, avec lien Meet pour une visioconférence. Modification et annulation mettent l'événement à jour.
- Sans Google configuré, la réservation fonctionne : pas de lecture d'agenda, pas de lien Meet, et l'e-mail à l'équipe le signale.

## 4. Connexion et API

- Mode API d'allauth (`allauth.headless`, client navigateur) : demande de code, validation, session par cookie `HttpOnly`, CSRF.
- Endpoints Ninja sous `/api/reservation/` : formats, créneaux, blocage, création, mes rendez-vous, modification, annulation, et lecture ou annulation par lien signé.
- En dev et en test, Next.js relaie `/api` et `/comptes` vers Django ; en production, Caddy le fait déjà (avec `/agenda` pour le retour OAuth).

## 5. E-mails

Tâches Celery avec nouvelles tentatives, chaque envoi inscrit dans `NotificationLog` :

- confirmation au visiteur, avec fichier `.ics` et liens signés pour modifier ou annuler ;
- modification et annulation ;
- alerte à l'équipe pour chaque réservation, modification et annulation ;
- gabarits d'allauth (code de connexion) repris aux couleurs du site.

## 6. Site

- `/reserver` reprend la maquette : e-mail, code, projet prérempli avec le plan de l'établi, format, créneau, confirmation. Heures affichées dans le fuseau du visiteur.
- `/mon-espace` : rendez-vous à venir et passés, modification, annulation, déconnexion.
- `/rendez-vous/[jeton]` : rendez-vous ouvert depuis un lien d'e-mail.

## 7. Tests

- pytest : calcul des créneaux (règles, exceptions, Google simulé, délais), chevauchement refusé, réservations simultanées, blocage, délai d'annulation, liens signés, e-mails et `.ics`.
- Playwright : parcours complet de réservation, code lu dans Mailpit, puis annulation depuis l'espace.

## Critères de validation

- [x] Un visiteur réserve de bout en bout et reçoit l'e-mail de confirmation avec le fichier `.ics`.
- [ ] Le rendez-vous apparaît dans Google Agenda avec un lien Meet (demande les accès Google ; testé seulement avec Google simulé).
- [x] Deux réservations simultanées du même créneau : une seule réussit.
- [x] Modification et annulation fonctionnent depuis l'espace et depuis le lien de l'e-mail, et sont refusées après la limite.
- [x] axe sans violation sur les nouvelles pages, dans les deux modes ; Lighthouse en CI vert.
- [x] `make test`, `make lint`, `make e2e` et la CI passent.
