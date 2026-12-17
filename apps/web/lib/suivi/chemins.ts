/**
 * Pages qui n'envoient jamais rien aux balises : l'adresse d'un rendez-vous contient un jeton secret
 * (lien de l'e-mail), l'espace visiteur montre des données personnelles, et les deux autres ne sont pas
 * des visites. Les balises lisent l'adresse complète de la page : sur ces pages, elles ne sont pas chargées.
 */
const MUETTES = [/^\/rendez-vous(\/|$)/, /^\/mon-espace(\/|$)/, /^\/interne(\/|$)/, /^\/apercu-effets(\/|$)/];

export function pageMuette(chemin: string = window.location.pathname): boolean {
  return MUETTES.some((motif) => motif.test(chemin));
}
