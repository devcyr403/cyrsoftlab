import { estConnu } from "./registre";
import type { Appareil, EffetConfig, Intensite } from "./types";

const APPAREILS: Appareil[] = ["mobile", "tablet", "desktop"];
const INTENSITES: Intensite[] = ["legere", "moyenne", "forte"];
const HEX = /^#[0-9A-Fa-f]{6}$/;

const nombre = (v: unknown, min: number, max: number, defaut: number): number => {
  const n = typeof v === "number" ? v : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut;
};
const couleur = (v: unknown): string => (typeof v === "string" && HEX.test(v.trim()) ? v.trim() : "");
const date = (v: unknown): string | null => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

/**
 * Valide et borne une configuration reçue (API ou message de l'aperçu) : une valeur hors limites ou
 * mal formée ne peut ni figer la page ni saturer le processeur. `null` si l'effet est inconnu.
 */
export function lireEffet(brut: unknown): EffetConfig | null {
  if (!brut || typeof brut !== "object") return null;
  const r = brut as Record<string, unknown>;
  if (typeof r.kind !== "string" || !estConnu(r.kind)) return null;
  const sizeMin = nombre(r.sizeMin, 0.5, 24, 1.5);
  const sizeMax = Math.max(sizeMin, nombre(r.sizeMax, 0.5, 24, 4.5));
  const pages = Array.isArray(r.pages)
    ? r.pages.filter((p): p is string => typeof p === "string" && p.startsWith("/")).slice(0, 100)
    : null;
  return {
    kind: r.kind,
    intensity: INTENSITES.includes(r.intensity as Intensite) ? (r.intensity as Intensite) : "moyenne",
    densityPct: nombre(r.densityPct, 25, 200, 100),
    maxParticles: nombre(r.maxParticles, 20, 600, 250),
    sizeMin,
    sizeMax,
    speedPct: nombre(r.speedPct, 20, 300, 100),
    opacityPct: nombre(r.opacityPct, 5, 100, 80),
    colorNight: couleur(r.colorNight),
    colorDay: couleur(r.colorDay),
    windPct: nombre(r.windPct, 0, 100, 30),
    devices: Array.isArray(r.devices) ? r.devices.filter((d): d is Appareil => APPAREILS.includes(d as Appareil)) : [],
    pages,
    start: date(r.start),
    end: date(r.end),
  };
}

export function lireReponse(brut: unknown): EffetConfig[] {
  const liste = brut && typeof brut === "object" ? (brut as { effets?: unknown }).effets : null;
  if (!Array.isArray(liste)) return [];
  return liste.map(lireEffet).filter((e): e is EffetConfig => e !== null);
}

/** Appareil selon la largeur de la fenêtre : mêmes seuils que Tailwind (md = 768, lg = 1024). */
export const appareilPour = (largeur: number): Appareil => (largeur < 768 ? "mobile" : largeur < 1024 ? "tablet" : "desktop");

/** « / » désigne l'accueil seul ; toute autre adresse couvre aussi les pages en dessous. */
export function pageConcernee(chemin: string, pages: string[] | null): boolean {
  if (pages === null) return true;
  const c = chemin.length > 1 ? chemin.replace(/\/+$/, "") : chemin;
  return pages.some((p) => (p === "/" ? c === "/" : c === p || c.startsWith(`${p}/`)));
}
