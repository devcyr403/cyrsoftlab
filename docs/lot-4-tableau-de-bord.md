# Lot 4 : tableau de bord de l'équipe

Objectif : l'équipe gère ses rendez-vous, ses disponibilités et ses prospects depuis l'admin Django (thème Unfold aux couleurs Forge), contacte un prospect en un clic et suit le parcours de conversion du site. L'assistant, les conversations et les rappels restent au lot 5 ; les demandes d'accès et de suppression des données au lot 6.

Branche : `lot-4/tableau-de-bord`, partie de `lot-3/reservation` (à rebaser sur `main` après validation des lots précédents).

Références : `docs/phase-3-architecture.md` (tableau de bord, table `events`, rôles), `maquettes/project/Admin.dc.html` (vue d'ensemble et textes).

## Décisions prises avec Dev (15 décembre 2026)

| Sujet | Choix |
| --- | --- |
| Statuts d'un prospect | Nouveau, À rappeler, RDV fixé, Devis envoyé, Client, Perdu. |
| Mesure des visites | Par visite (onglet du navigateur), sans cookie ni identifiant durable : l'indicateur s'appelle « Visites · 7 j ». |
| Rubrique « Conversations » | Masquée jusqu'au lot 5. |
| Demandes d'accès et de suppression des données | Lot 6. |
| Rôles | Administrateur (tout) et Commercial (rendez-vous, disponibilités, prospects, notes ; ni réglages ni équipe). |
| Rendez-vous créé par l'équipe | Oui, avec les mêmes règles de créneaux et le même e-mail que sur le site. |

## 1. Vue d'ensemble

Page d'accueil de l'admin, d'après la maquette :

- salutation, rendez-vous du jour et prospects à rappeler ;
- quatre indicateurs : visites sur 7 jours, prospects ouverts, rendez-vous de la semaine, conversion (rendez-vous réservés sur visites, 7 jours) ;
- semaine en cours du lundi au vendredi, à l'heure de l'équipe ; un clic ouvre le rendez-vous ;
- « À traiter » : prospects nouveaux, à rappeler ou dont la prochaine action est échue, avec E-mail, WhatsApp et Appeler ;
- prospects récents, parcours de conversion, services les plus consultés ;
- bouton « Ouvrir des créneaux » vers les disponibilités.

Le bandeau « Données de démo » de la maquette s'affiche seulement si des données [DÉMO] existent.

## 2. Rendez-vous

- Vue semaine et liste, filtres par statut, format et membre de l'équipe.
- Actions existantes du lot 3 : confirmer, annuler, honoré, absent ; report depuis la fiche.
- « Nouveau rendez-vous » : adresse e-mail du prospect (compte créé s'il manque), nom, téléphone, entreprise, format, puis choix parmi les créneaux libres. Confirmation et Google Agenda comme sur le site.

## 3. Prospects

- Champs ajoutés : prochaine action et sa date.
- Notes internes et historique (`Note`, `Activity`) sur la fiche.
- Contact en un clic : e-mail (`mailto:`), WhatsApp (`wa.me`), appel (`tel:`). Chaque clic est inscrit dans l'historique.
- Un prospect qui réserve passe en « RDV fixé ».

## 4. Statistiques

- Table `events` : nom de l'étape, chemin, détail court (par exemple la solution vue), date. Ni adresse IP, ni cookie, ni compte.
- Étapes envoyées par le site : `visite` (une fois par onglet), `etabli` (premier outil posé), `solution` (page solution vue), `reservation_debut` (code demandé). `reservation` est enregistrée par l'API à la réservation.
- Écran « Statistiques » : parcours de conversion et services consultés sur 7, 30 ou 90 jours.
- Envoi limité par adresse IP, noms d'étapes et longueurs contrôlés.

## 5. Équipe et sécurité

- Groupes « Administrateur » et « Commercial » créés par migration avec leurs permissions ; menu filtré selon les droits.
- Double authentification toujours obligatoire ; historique des actions de l'admin conservé.

## 6. Données de démonstration

- `python manage.py donnees_demo` crée une semaine de prospects et de rendez-vous marqués [DÉMO] (adresses `demo-…@exemple.tg`), sans envoyer d'e-mail.
- `python manage.py donnees_demo --supprimer` les efface.

## 7. Tests

- pytest : droits par rôle, indicateurs, semaine, création d'un rendez-vous par l'équipe, historique des contacts, événements, données de démo.
- Playwright : événements envoyés par le site.
- axe sur la vue d'ensemble, la semaine et les statistiques, en modes clair et sombre.

## Critères de validation

- [x] L'équipe gère une semaine de rendez-vous de test (données [DÉMO]) : confirmer, reporter, annuler, marquer honoré ou absent, créer un rendez-vous.
- [x] Un commercial n'accède ni aux réglages ni à la gestion de l'équipe.
- [x] Le parcours de conversion reflète les visites et réservations faites sur le site.
- [x] axe sans violation sur les écrans sur mesure ; `make test`, `make lint`, `make e2e` et la CI passent.
