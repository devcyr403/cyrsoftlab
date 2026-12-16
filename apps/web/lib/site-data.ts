/**
 * Réglages et textes du site, lus dans l'admin par GET /api/site (lot 7).
 * Mis en cache (étiquette « site ») : l'admin demande un rafraîchissement à chaque enregistrement
 * (app/interne/revalider), sinon le cache se renouvelle toutes les 5 minutes. Si l'API ne répond pas
 * (build de l'image, panne), le site garde les textes d'origine et des réglages vides.
 */

import { cacheLife, cacheTag } from "next/cache";
import { fetchInterne } from "./api-interne";
import { appliquer, type Contenus, DEFAUTS } from "./contenus";
import { valider } from "./suivi/formats";
import type { ConfigSuivi } from "./suivi/types";

export interface Parametres {
  identite: { nom: string; slogan: string; logo: string; favicon: string; image_partage: string };
  coordonnees: {
    email: string;
    telephone: string;
    whatsapp: string;
    ville: string;
    adresse: string;
    horaires: string;
    reseaux: Partial<Record<Reseau, string>>;
  };
  legal: {
    raison_sociale: string;
    forme_juridique: string;
    capital: string;
    siege: string;
    immatriculation: string;
    identifiant_fiscal: string;
    directeur_publication: string;
    hebergeur: string;
  };
  referencement: { indexation: boolean; google_verification: string; bing_verification: string };
  suivi: ConfigSuivi;
}

export type Reseau = "facebook" | "instagram" | "linkedin" | "tiktok" | "youtube" | "x";

export const RESEAUX: { id: Reseau; nom: string }[] = [
  { id: "facebook", nom: "Facebook" },
  { id: "instagram", nom: "Instagram" },
  { id: "linkedin", nom: "LinkedIn" },
  { id: "tiktok", nom: "TikTok" },
  { id: "youtube", nom: "YouTube" },
  { id: "x", nom: "X" },
];

export const PARAMETRES_VIDES: Parametres = {
  identite: {
    nom: "CyrSoftLab",
    slogan: "Solutions numériques sur mesure, de l'idée au lancement.",
    logo: "",
    favicon: "",
    image_partage: "",
  },
  coordonnees: { email: "", telephone: "", whatsapp: "", ville: "", adresse: "", horaires: "", reseaux: {} },
  legal: {
    raison_sociale: "",
    forme_juridique: "",
    capital: "",
    siege: "",
    immatriculation: "",
    identifiant_fiscal: "",
    directeur_publication: "",
    hebergeur: "",
  },
  referencement: { indexation: true, google_verification: "", bing_verification: "" },
  suivi: {},
};

export interface Site {
  parametres: Parametres;
  contenus: Contenus;
  /** false : l'API n'a pas répondu, textes d'origine affichés. */
  enLigne: boolean;
}

function fusion(base: Parametres, recu: Partial<Parametres> | undefined): Parametres {
  if (!recu) return base;
  return {
    identite: { ...base.identite, ...recu.identite },
    coordonnees: { ...base.coordonnees, ...recu.coordonnees, reseaux: recu.coordonnees?.reseaux ?? {} },
    legal: { ...base.legal, ...recu.legal },
    referencement: { ...base.referencement, ...recu.referencement },
    // Seules les intégrations aux formats valides sont gardées : bandeau, pied de page et balises en dépendent.
    suivi: valider(recu.suivi),
  };
}

export async function getSite(): Promise<Site> {
  "use cache";
  cacheTag("site");
  // Un seul cacheLife par appel : 5 minutes si l'API répond, 30 secondes sinon.
  try {
    const res = await fetchInterne("/api/site", { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = (await res.json()) as { parametres?: Partial<Parametres>; textes?: Record<string, string> };
    cacheLife({ stale: 60, revalidate: 300, expire: 86400 });
    return {
      parametres: fusion(PARAMETRES_VIDES, data.parametres),
      contenus: appliquer(DEFAUTS, data.textes ?? {}),
      enLigne: true,
    };
  } catch {
    // Build de l'image (pas d'API) ou panne : textes d'origine, nouvel essai rapide.
    cacheLife({ stale: 30, revalidate: 30, expire: 3600 });
    return { parametres: PARAMETRES_VIDES, contenus: DEFAUTS, enLigne: false };
  }
}

/** Remplace {nom}, {email} et {raison_sociale} dans un texte de l'admin. */
export function remplir(texte: string, p: Parametres): string {
  const valeurs: Record<string, string> = {
    nom: p.identite.nom,
    email: p.coordonnees.email
      ? `[${p.coordonnees.email}](mailto:${p.coordonnees.email})`
      : "l’adresse indiquée dans les mentions légales",
    raison_sociale: p.legal.raison_sociale || p.identite.nom,
  };
  return texte.replace(/\{(nom|email|raison_sociale)\}/g, (_, k: string) => valeurs[k] ?? "");
}
