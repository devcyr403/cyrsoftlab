/** Les six étapes de la méthode (maquettes/project/Methode.dc.html). */
export interface MethodStep {
  name: string;
  when: string;
  does: string;
  gets: string;
}

export const METHOD_STEPS: MethodStep[] = [
  { name: "Idée", when: "On écoute", does: "Un échange pour comprendre votre activité, vos clients et ce qui vous fait perdre du temps.", gets: "Un résumé de votre besoin et nos premières pistes" },
  { name: "Plan", when: "On cadre", does: "Nous traduisons le besoin en fonctionnalités, en priorités et en calendrier.", gets: "Un plan clair et un devis détaillé" },
  { name: "Maquette", when: "On montre", does: "Vous voyez et testez votre outil avant qu’une ligne de code soit écrite.", gets: "Une maquette interactive à tester" },
  { name: "Construction", when: "On fabrique", does: "Nous développons par étapes et vous montrons chaque avancée.", gets: "Des versions testables tout au long du chantier" },
  { name: "Mise en service", when: "On lance", does: "Mise en ligne, paiements activés, votre équipe prend la main.", gets: "Votre outil en ligne et une prise en main guidée" },
  { name: "Suivi", when: "On reste là", does: "Nous surveillons, corrigeons et faisons évoluer l’outil avec vous.", gets: "Maintenance et améliorations" },
];
