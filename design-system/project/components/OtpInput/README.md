Saisie du code de vérification à usage unique, étape 2 de la réservation.

## Comportement
Six cases aux chiffres en `display`, le focus avance tout seul, Retour arrière recule. Une case remplie prend un trait `ember` en bas. La première case accepte le remplissage automatique du code reçu (`one-time-code`). `onComplete` reçoit le code dès que les six chiffres sont saisis.

## Ce que fournit le consommateur
Le texte au-dessus (« Code envoyé à nom@… »), le lien « Renvoyer le code » et le délai d'expiration en `caution` quand il reste moins d'une minute.
