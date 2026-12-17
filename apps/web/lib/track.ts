/**
 * Étapes du parcours envoyées au tableau de bord (lot 4) : anonymes, sans cookie ni identifiant.
 * navigator.sendBeacon ne bloque pas la page et part même si l'on quitte la page.
 */

import { signaler } from "./suivi";

export type TrackName = "visite" | "etabli" | "solution" | "reservation_debut";

const ENDPOINT = "/api/statistiques/evenements";

export function track(name: TrackName, detail = ""): void {
  // Balises marketing : seules ces deux étapes ont un équivalent (la page vue vient de SuiviClient).
  if (name === "solution" || name === "reservation_debut") signaler(name, detail);
  if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") return;
  const body = JSON.stringify({ name, path: window.location.pathname, detail });
  try {
    navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
  } catch {
    // Mesure facultative : une erreur d'envoi ne doit jamais gêner le visiteur.
  }
}

/** Une seule fois par onglet (sessionStorage) : une visite, un premier usage de l'établi. */
export function trackOnce(name: TrackName, detail = ""): void {
  const key = `cs-track:${name}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // Stockage bloqué : on compte quand même, au pire deux fois.
  }
  track(name, detail);
}
