/** Intégrations actives et complètes, telles que l'API les envoie (GET /api/site, bloc « suivi »). */
export interface ConfigSuivi {
  meta?: { pixel_id: string };
  ga4?: { mesure_id: string };
  ads?: { conversion_id: string; libelle: string };
  tiktok?: { pixel_id: string };
}

export type IdFournisseur = "meta" | "ga4" | "ads" | "tiktok";

/** Catégorie de consentement : « mesure » (audience) ou « publicite ». Ce sont aussi les clés du choix enregistré. */
export type Categorie = "mesure" | "publicite";

/** « page » : page affichée. Les autres viennent de track() ou de l'écran de confirmation de réservation. */
export type Etape = "page" | "solution" | "reservation_debut" | "reservation";
export type EtapeSignalee = Exclude<Etape, "page">;
