import { pageMuette } from "./chemins";
import { type Choix, EVENEMENT_CHOIX, lire, supprimerCookiesTiers } from "./consentement";
import { valider } from "./formats";
import { FOURNISSEURS, IDS } from "./fournisseurs";
import type { ConfigSuivi, EtapeSignalee, IdFournisseur } from "./types";

/**
 * Suivi marketing côté navigateur. Rien n'est chargé ni envoyé sans l'accord de la catégorie du fournisseur.
 * Les événements du site arrivent par signaler() ; les pages vues par pageAffichee() (SuiviClient).
 */

let config: ConfigSuivi = {};
let choix: Choix | null = null;
let initialise = false;
const charges = new Set<IdFournisseur>();
// Événements émis avant l'initialisation (l'ordre d'hydratation n'est pas garanti) : rejoués ensuite.
const attente: Array<[EtapeSignalee, string]> = [];

function autorise(id: IdFournisseur): boolean {
  const f = FOURNISSEURS[id];
  return f.configure(config) && choix?.[f.categorie] === true;
}

function activer(id: IdFournisseur): void {
  FOURNISSEURS[id].charger(config);
  charges.add(id);
  FOURNISSEURS[id].envoyer(config, "page", "");
}

function surChoix(nouveau: Choix): void {
  choix = nouveau;
  // Une balise chargée dont la catégorie n'est plus acceptée : on arrête tout, on efface ses cookies et on
  // recharge la page pour retirer ses scripts de la session.
  if ([...charges].some((id) => !autorise(id))) {
    supprimerCookiesTiers();
    window.location.reload();
    return;
  }
  if (pageMuette()) return;
  for (const id of IDS) if (autorise(id) && !charges.has(id)) activer(id);
}

export function initialiser(c: ConfigSuivi): void {
  if (initialise) return;
  initialise = true;
  config = valider(c);
  choix = lire();
  window.addEventListener(EVENEMENT_CHOIX, (e) => surChoix((e as CustomEvent<Choix>).detail));
}

/** À chaque page affichée : chargement des balises autorisées (première fois) ou page vue, puis événements en attente. */
export function pageAffichee(): void {
  if (!initialise || pageMuette()) return;
  for (const id of IDS) {
    if (!autorise(id)) continue;
    if (charges.has(id)) FOURNISSEURS[id].envoyer(config, "page", "");
    else activer(id);
  }
  for (const [etape, detail] of attente.splice(0)) signaler(etape, detail);
}

/** Étape du parcours (solution consultée, réservation commencée ou confirmée) vers les balises chargées. */
export function signaler(etape: EtapeSignalee, detail = ""): void {
  if (typeof window === "undefined") return;
  if (!initialise) {
    attente.push([etape, detail]);
    return;
  }
  if (pageMuette()) return;
  for (const id of IDS) if (autorise(id) && charges.has(id)) FOURNISSEURS[id].envoyer(config, etape, detail);
}
