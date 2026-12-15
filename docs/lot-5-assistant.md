# Lot 5 : assistant et rappels

Objectif : un visiteur pose ses questions à un assistant qui connaît les services de CyrSoftLab, l'oriente vers une solution, lui propose un rendez-vous ou le passe à l'équipe. L'équipe retrouve chaque conversation et son résumé dans l'admin. Les rendez-vous donnent lieu à deux rappels par e-mail. L'API WhatsApp Business et l'anglais restent hors périmètre.

Branche : `lot-5/assistant`, partie de `lot-4/tableau-de-bord`.

## Décisions prises avec Dev (15 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Modèle | Claude Opus 5.5 (`claude-opus-5-5`), par le SDK Python `anthropic`. Modèle réglable par `LLM_MODEL`. |
| Hébergement de la boucle | Dans Django (Messages API et outils écrits côté serveur), comme prévu par l'architecture. Managed Agents écarté : conteneur et historique gardés chez Anthropic par session. |
| Plafond de dépense | `LLM_BUDGET_MENSUEL` en dollars, à fournir. Vide : pas de plafond. |
| Sans clé ou plafond atteint | Mode guidé : les réponses à choix de la maquette, sans texte libre. Même mode en CI. |
| Rappels | E-mail la veille (24 h avant) et une heure avant ; délais réglables dans les règles de réservation. |
| WhatsApp | Liens `wa.me` seulement ; pas d'API WhatsApp Business (compte Meta non vérifié). |

## 1. Assistant sur le site

- Bouton d'ouverture en bas de page sur toutes les pages publiques ; panneau d'après `maquettes/project/Assistant.dc.html` (plein écran sur mobile). Le code du panneau n'est chargé qu'à l'ouverture.
- Première phrase : « Je suis un assistant automatique. Vous pouvez demander l'équipe à tout moment. » Le bouton « Parler à l'équipe » reste visible.
- Point « En ligne » seulement quand le modèle répond (pas en mode guidé).
- Les boutons « Parler à l'assistant » du site ouvrent le panneau.
- Conversation anonyme : un jeton aléatoire gardé dans l'onglet (sessionStorage), sans cookie.
- Clavier, lecteur d'écran (zone `aria-live`), Jour et Nuit, `prefers-reduced-motion`.

## 2. Assistant côté API

- Outils : présenter une solution, lire les créneaux libres, enregistrer le prospect (seulement avec l'e-mail donné par le visiteur), proposer la réservation, passer la main à l'équipe.
- Connaissances : fiches modifiables dans l'admin (services, méthode, formats de rendez-vous, questions fréquentes), reprises au départ des textes du site. Aucun prix ni délai qui n'y figure.
- Garde-fous : 30 messages par conversation, 500 caractères par message, 10 conversations par heure et par adresse IP, aucune donnée sensible demandée, consignes contre le détournement.
- Coût suivi à chaque réponse (jetons et dollars) ; au-delà du plafond mensuel, mode guidé et alerte à l'équipe.
- Résumé enregistré sur la fiche prospect et envoyé à l'équipe : à la demande d'un humain, à l'enregistrement du prospect, ou après 30 minutes sans message.

## 3. Admin

- Rubrique « Conversations » (fil, résumé, coût, prospect lié), visible par l'administrateur et le commercial.
- Fiches de connaissances dans les Réglages (administrateur).
- Étape « Assistant ouvert » dans le parcours de conversion.
- Conversations supprimées après 12 mois.

## 4. Rappels

- Tâche Celery Beat toutes les 5 minutes ; un rappel par rendez-vous actif et par délai, jamais deux (journal des envois).
- E-mail avec date, heure, format, lien de visio s'il existe et lien « Modifier ou annuler ».
- La phrase « Vous recevrez un rappel avant le rendez-vous » revient sur l'écran de confirmation.

## 5. Tests

- pytest avec un modèle simulé : boucle d'outils, garde-fous, plafond, mode guidé, résumé, purge, rappels à heure fixe.
- `python manage.py scenarios_assistant` : dix scénarios contre le vrai modèle (clé requise, lancé avec l'accord de Dev).
- Playwright et axe sur le panneau, en mode guidé, Jour et Nuit, ordinateur et mobile.

## Critères de validation

- [ ] Dix scénarios de conversation réussis avec le vrai modèle.
- [ ] Rappels reçus aux bons moments dans Mailpit (veille et une heure avant).
- [ ] Mode guidé utilisable sans clé ; résumé reçu par l'équipe.
- [ ] axe sans violation sur le panneau ; `make test`, `make lint`, `make e2e` et la CI passent.
