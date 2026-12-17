import type { ConfigSuivi } from "./types";

/**
 * Mêmes formats que l'API (apps/api/contenus/models.py). Ils sont revérifiés ici parce que les identifiants
 * entrent dans des adresses de script : une valeur qui ne les respecte pas n'est jamais utilisée.
 */
export const FORMATS = {
  meta: /^\d{10,20}$/,
  ga4: /^G-[A-Z0-9]{6,12}$/,
  adsId: /^AW-\d{6,12}$/,
  adsLibelle: /^[A-Za-z0-9_-]{6,40}$/,
  tiktok: /^[A-Z0-9]{10,30}$/,
} as const;

export function valider(c: ConfigSuivi | undefined): ConfigSuivi {
  const out: ConfigSuivi = {};
  if (!c) return out;
  // Le JSON de l'API peut en théorie contenir autre chose qu'une chaîne : le type est contrôlé avant le format.
  if (c.meta && typeof c.meta.pixel_id === "string" && FORMATS.meta.test(c.meta.pixel_id)) {
    out.meta = { pixel_id: c.meta.pixel_id };
  }
  if (c.ga4 && typeof c.ga4.mesure_id === "string" && FORMATS.ga4.test(c.ga4.mesure_id)) {
    out.ga4 = { mesure_id: c.ga4.mesure_id };
  }
  if (
    c.ads &&
    typeof c.ads.conversion_id === "string" &&
    FORMATS.adsId.test(c.ads.conversion_id) &&
    typeof c.ads.libelle === "string" &&
    FORMATS.adsLibelle.test(c.ads.libelle)
  ) {
    out.ads = { conversion_id: c.ads.conversion_id, libelle: c.ads.libelle };
  }
  if (c.tiktok && typeof c.tiktok.pixel_id === "string" && FORMATS.tiktok.test(c.tiktok.pixel_id)) {
    out.tiktok = { pixel_id: c.tiktok.pixel_id };
  }
  return out;
}
