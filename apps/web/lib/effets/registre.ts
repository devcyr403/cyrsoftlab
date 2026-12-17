import type { EffetFabrique } from "./types";

/**
 * Moteurs des effets, chargés à la demande : tant qu'un effet n'est pas actif sur la page, son code
 * n'est pas téléchargé. Pour ajouter un effet : écrire `lib/effets/<code>.ts` (export par défaut d'une
 * `EffetFabrique`), l'inscrire ici, puis le déclarer dans apps/api/effets/registry.py.
 */
export const MOTEURS: Record<string, () => Promise<{ default: EffetFabrique }>> = {
  neige: () => import("./neige"),
  /** Variante mobile de la neige (voir EffetsSaisonniersClient) ; pas un effet de l'admin. */
  braises: () => import("./braises"),
};

export const estConnu = (kind: string): boolean => Object.hasOwn(MOTEURS, kind);
