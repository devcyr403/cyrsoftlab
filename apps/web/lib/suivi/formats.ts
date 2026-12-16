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
  if (c.meta && FORMATS.meta.test(c.meta.pixel_id)) out.meta = { pixel_id: c.meta.pixel_id };
  if (c.ga4 && FORMATS.ga4.test(c.ga4.mesure_id)) out.ga4 = { mesure_id: c.ga4.mesure_id };
  if (c.ads && FORMATS.adsId.test(c.ads.conversion_id) && FORMATS.adsLibelle.test(c.ads.libelle)) {
    out.ads = { conversion_id: c.ads.conversion_id, libelle: c.ads.libelle };
  }
  if (c.tiktok && FORMATS.tiktok.test(c.tiktok.pixel_id)) out.tiktok = { pixel_id: c.tiktok.pixel_id };
  return out;
}
