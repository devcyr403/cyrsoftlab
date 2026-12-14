Saisie du code de vérification à usage unique, étape 2 de la réservation.

## Comportement
Six cases, le focus avance tout seul, Retour arrière recule. La première case accepte le remplissage automatique du code reçu par SMS ou e-mail (`one-time-code`). `onComplete` reçoit le code dès que les six chiffres sont saisis.

## Ce que fournit le consommateur
Le texte au-dessus (« Code envoyé à nom@… »), le lien « Renvoyer le code » et le délai d'expiration en `caution` quand il reste moins d'une minute.
