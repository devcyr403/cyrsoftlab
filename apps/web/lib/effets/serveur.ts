import { lireReponse } from "./config";
import type { EffetConfig } from "./types";

/**
 * Effets à afficher, lus dans l'API Django à chaque page (réglages de l'admin, sans déploiement). L'appel est
 * fait dans un bloc Suspense : la page part sans l'attendre. C'est l'API qui garde la réponse en cache
 * (Redis) et la vide à chaque enregistrement dans l'admin. API injoignable : aucun effet.
 */
export async function chargerEffets(): Promise<EffetConfig[]> {
  const api = (process.env.API_INTERNAL_URL || "http://localhost:8000").replace(/\/$/, "");
  try {
    const reponse = await fetch(`${api}/api/effets/saisonniers`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    return reponse.ok ? lireReponse(await reponse.json()) : [];
  } catch {
    return [];
  }
}
