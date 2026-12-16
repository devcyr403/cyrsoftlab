/**
 * Registre des contenus modifiables : textes d'origine (fichiers de lib/content), clés stables et libellés
 * pour l'admin. Chaque texte est repéré par son chemin (« ouverture.titre », « etapes_methode.2.does »).
 * Les listes gardent leur nombre d'éléments et leurs identifiants : l'admin change les textes, pas la structure.
 */

import { SECTORS } from "./content/etabli";
import { CAPABILITIES, SCENARIOS } from "./content/ia";
import { METHOD_STEPS } from "./content/methode";
import { PROTOTYPES } from "./content/prototypes";
import { NEEDS, SOLUTIONS } from "./content/solutions";
import { TEXTES } from "./content/textes";

export const DEFAUTS = {
  ...TEXTES,
  cartes_solutions: SOLUTIONS,
  besoins: NEEDS,
  etapes_methode: METHOD_STEPS,
  cartes_prototypes: PROTOTYPES,
  scenarios_ia: SCENARIOS,
  capacites_ia: CAPABILITIES,
  metiers_etabli: SECTORS,
};

export type Contenus = typeof DEFAUTS;

/** Champs techniques : jamais modifiables (identifiants, adresses, réglages d'affichage). */
const TECHNIQUES = new Set(["id", "slug", "tone", "tilt", "etabli"]);

/** Rubriques de l'admin, dans l'ordre des pages. */
const RUBRIQUES: Record<string, string> = {
  seo: "Référencement",
  entete: "En-tête (toutes les pages)",
  ouverture: "Accueil · Ouverture",
  etabli: "Accueil · Établi",
  metiers_etabli: "Accueil · Établi : métiers et outils",
  solutions: "Accueil · Solutions",
  cartes_solutions: "Accueil · Solutions : cartes et pages",
  besoins: "Accueil · Solutions : besoins",
  methode: "Accueil · Méthode",
  etapes_methode: "Accueil · Méthode : étapes",
  ia: "Accueil · IA et automatisation",
  scenarios_ia: "Accueil · IA : exemples",
  capacites_ia: "Accueil · IA : savoir-faire",
  prototypes: "Accueil · Prototypes",
  cartes_prototypes: "Accueil · Prototypes : cartes",
  conclusion: "Accueil · Conclusion",
  barre_mobile: "Accueil · Barre mobile",
  page_solution: "Pages solutions",
  pied: "Pied de page (toutes les pages)",
  mentions: "Mentions légales",
  confidentialite: "Politique de confidentialité",
  conditions: "Conditions générales",
};

/** Libellés des champs des listes (noms anglais du code). */
const CHAMPS: Record<string, string> = {
  title: "Titre",
  benefit: "Bénéfice",
  sector: "Métier",
  adds: "Ajout au plan",
  label: "Libellé",
  appTitle: "Titre de l'écran",
  appAction: "Bouton de l'écran",
  planTitle: "Titre du plan",
  items: "Article",
  name: "Nom",
  meta: "Prix ou détail",
  tools: "Outil",
  q: "Question",
  a: "Réponse",
  tag: "Étiquette",
  when: "Moment",
  does: "Ce que nous faisons",
  gets: "Ce que vous recevez",
  t: "Titre",
  d: "Description",
  time: "Heure",
  message: "Message",
  fields: "Information",
  k: "Intitulé",
  v: "Valeur",
  actions: "Action",
};

export interface EntreeTexte {
  cle: string;
  rubrique: string;
  libelle: string;
  defaut: string;
  ordre: number;
  multiligne: boolean;
  markdown: boolean;
  longueur_max: number;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const libelleDe = (part: string) => CHAMPS[part] ?? capital(part.replaceAll("_", " "));

/** Nom d'un élément de liste dans l'admin : son libellé d'origine (« Restaurant », « Idée »), sinon son rang. */
function nomElement(value: unknown, i: number): string {
  if (value && typeof value === "object") {
    for (const k of ["label", "sector", "name", "tag", "t", "title"]) {
      const v = (value as Record<string, unknown>)[k];
      if (typeof v === "string" && v) return `${i + 1}. ${v}`;
    }
  }
  return `n° ${i + 1}`;
}

/** Liste à plat de tous les textes modifiables, avec leur texte d'origine (export vers l'API). */
export function aplatir(source: unknown = DEFAUTS): EntreeTexte[] {
  const out: EntreeTexte[] = [];
  const walk = (value: unknown, path: string[], labels: string[]) => {
    if (typeof value === "string") {
      const top = path[0]!;
      const markdown = path.at(-1) === "corps";
      out.push({
        cle: path.join("."),
        rubrique: RUBRIQUES[top] ?? capital(top),
        libelle: labels.join(" · "),
        defaut: value,
        ordre: out.length,
        multiligne: markdown || value.length > 90 || value.includes("\n"),
        markdown,
        longueur_max: markdown ? 20000 : Math.min(Math.max(Math.ceil(value.length * 1.6), 40), 600),
      });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v, i) => {
        const parent = path.at(-1) ?? "";
        const nested = path.length > 1;
        const label = nested ? `${libelleDe(parent)} ${i + 1}` : nomElement(v, i);
        walk(v, [...path, String(i)], nested ? [...labels.slice(0, -1), label] : [...labels, label]);
      });
      return;
    }
    if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (TECHNIQUES.has(k) || typeof v === "number" || typeof v === "boolean") continue;
        const label = path.length === 0 ? [] : [...labels, libelleDe(k)];
        walk(v, [...path, k], label);
      }
    }
  };
  walk(source, [], []);
  return out;
}

/** Applique les textes modifiés dans l'admin (clé → texte) sur les textes d'origine. */
export function appliquer<T>(source: T, textes: Record<string, string>, prefix = ""): T {
  if (typeof source === "string") {
    const v = textes[prefix];
    return (typeof v === "string" && v.trim() !== "" ? v : source) as T;
  }
  if (Array.isArray(source)) {
    return source.map((v, i) => appliquer(v, textes, prefix ? `${prefix}.${i}` : String(i))) as T;
  }
  if (source && typeof source === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(source)) {
      out[k] = TECHNIQUES.has(k) ? v : appliquer(v, textes, prefix ? `${prefix}.${k}` : k);
    }
    return out as T;
  }
  return source;
}
