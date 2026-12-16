/**
 * Adresse publique du site, fixée au build (NEXT_PUBLIC_SITE_URL). Nom, coordonnées et informations
 * légales se règlent dans l'admin (rubrique Site) et se lisent avec getSite() (lib/site-data.ts).
 */

const clean = (v: string | undefined) => (v ?? "").trim();

export const SITE = {
  url: clean(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000",
};

/** Lien wa.me à partir d'un numéro au format international (chiffres seulement). */
export function whatsappLink(number: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}`;
}
