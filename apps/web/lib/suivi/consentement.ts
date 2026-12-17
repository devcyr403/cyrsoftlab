import type { Categorie } from "./types";

/** À augmenter quand les catégories ou les fournisseurs changent : le choix est alors redemandé. */
export const VERSION = 1;
/** Clé du choix dans localStorage (lue aussi par index.ts pour l'évènement « storage »). */
export const CLE = "cs-consent";

/** Émis (window) à chaque enregistrement du choix ; le détail est le choix. */
export const EVENEMENT_CHOIX = "cs-consent";
/** Émis (window) par « Gérer mes cookies » pour rouvrir le bandeau. */
export const EVENEMENT_OUVRIR = "cs-consent-ouvrir";

/** Catégories proposées au visiteur au moment de son choix. */
export type Offre = Record<Categorie, boolean>;

export type Choix = Record<Categorie, boolean> & { offre: Offre; version: number; date: string };

/**
 * Lecture d'une valeur brute du stockage ; null si absente, illisible ou d'une autre version.
 * Une valeur sans « offre » (enregistrée avant son ajout) est lue comme si aucune catégorie n'avait été
 * proposée : le bandeau est redemandé dès qu'une catégorie est proposée.
 */
export function analyser(brut: string): Choix | null {
  if (!brut) return null;
  try {
    const c = JSON.parse(brut) as Partial<Choix>;
    if (c.version !== VERSION || typeof c.mesure !== "boolean" || typeof c.publicite !== "boolean") return null;
    const offre: Offre = { mesure: c.offre?.mesure === true, publicite: c.offre?.publicite === true };
    return { version: c.version, mesure: c.mesure, publicite: c.publicite, offre, date: String(c.date ?? "") };
  } catch {
    return null;
  }
}

/** Une catégorie proposée aujourd'hui ne l'était pas au moment du choix : le choix est redemandé. */
export const incomplet = (choix: Choix, proposees: Offre): boolean =>
  (proposees.mesure && !choix.offre.mesure) || (proposees.publicite && !choix.offre.publicite);

export function brut(): string {
  try {
    return localStorage.getItem(CLE) ?? "";
  } catch {
    return "";
  }
}

export const lire = (): Choix | null => analyser(brut());

export function enregistrer(mesure: boolean, publicite: boolean, offre: Offre): Choix {
  // Date en UTC (ISO 8601), comme toutes les dates du projet.
  const choix: Choix = { version: VERSION, mesure, publicite, offre, date: new Date().toISOString() };
  try {
    localStorage.setItem(CLE, JSON.stringify(choix));
  } catch {
    // Stockage bloqué : le choix vaut pour la page affichée seulement.
  }
  window.dispatchEvent(new CustomEvent<Choix>(EVENEMENT_CHOIX, { detail: choix }));
  return choix;
}

/** Abonnement pour useSyncExternalStore : le choix change dans cet onglet ou dans un autre. */
export function abonner(rappel: () => void): () => void {
  window.addEventListener(EVENEMENT_CHOIX, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT_CHOIX, rappel);
    window.removeEventListener("storage", rappel);
  };
}

export const demanderLeChoix = (): void => {
  window.dispatchEvent(new Event(EVENEMENT_OUVRIR));
};

/**
 * Cookies posés par les balises, par catégorie (noms documentés par les fournisseurs, à recontrôler si l'un
 * d'eux change) : mesure = Google Analytics _ga et _ga_<id> ; publicité = Meta _fbp et _fbc, Google Ads
 * _gcl_*, TikTok _ttp et _tt_enable_cookie.
 */
const COOKIES_TIERS: Record<Categorie, RegExp> = {
  mesure: /^(_ga|_ga_.+)$/,
  publicite: /^(_fbp|_fbc|_gcl_.+|_ttp|_tt_enable_cookie)$/,
};

/** Efface les cookies des balises des catégories données, sur le domaine de la page et ses domaines parents. */
export function supprimerCookiesTiers(categories: Categorie[]): void {
  if (categories.length === 0) return;
  const motifs = categories.map((c) => COOKIES_TIERS[c]);
  const parties = window.location.hostname.split(".");
  const domaines: (string | null)[] = [null];
  for (let i = 0; i < parties.length - 1; i++) domaines.push(parties.slice(i).join("."));
  for (const morceau of document.cookie.split(";")) {
    const nom = morceau.split("=")[0]?.trim();
    if (!nom || !motifs.some((m) => m.test(nom))) continue;
    for (const domaine of domaines) {
      document.cookie = `${nom}=; Max-Age=0; Path=/${domaine ? `; Domain=${domaine}` : ""}`;
    }
  }
}
