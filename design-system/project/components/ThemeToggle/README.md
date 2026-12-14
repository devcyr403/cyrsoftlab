Interrupteur Jour / Nuit, dans l'en-tête du site et du tableau de bord.

## Comportement
- Au premier chargement, le site suit la préférence de l'appareil (`prefers-color-scheme`) ; sans préférence, il s'ouvre en Nuit.
- Un choix du visiteur passe avant la préférence de l'appareil et est retenu (`localStorage`, clé `cs-theme`), y compris pour l'assistant et la réservation.
- Le changement se fait par un fondu des couleurs sur `duration-base` ; avec la réduction des animations, il est immédiat.
- Le mode actif est en `pill`, avec son icône en `ember` (Nuit) ou `amber` (Jour), et annoncé par `aria-pressed`.

## Ce que fournit le consommateur
Rien pour l'usage courant : le composant pose `data-theme` sur `<html>`. Une application qui gère elle-même le mode passe `value` et `onChange`.

## À poser
Une fois par page, en haut à droite, à côté du bouton principal. Jamais dans le corps de page.
