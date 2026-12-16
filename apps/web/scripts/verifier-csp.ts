/**
 * Contrôle que la CSP du site (infra/Caddyfile, bloc « Tout le reste ») autorise chaque domaine des balises
 * du module de suivi, dans script-src, connect-src et img-src.
 *   pnpm --filter @cyrsoftlab/web suivi:verifier-csp
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { DOMAINES } from "../lib/suivi/fournisseurs";

const caddyfile = readFileSync(path.join(import.meta.dirname, "../../../infra/Caddyfile"), "utf8");
const lignes = caddyfile.split("\n");
const debut = lignes.findIndex((l) => l.includes("# Tout le reste : le site Next.js."));
const csp = debut < 0 ? "" : (lignes.slice(debut).find((l) => l.includes("Content-Security-Policy")) ?? "");
if (debut < 0 || !csp) {
  console.error("CSP du site introuvable dans infra/Caddyfile (bloc « Tout le reste : le site Next.js. »).");
  process.exit(1);
}

const directive = (nom: string): string[] => {
  const m = csp.match(new RegExp(`(?<![\\w-])${nom} ([^;"]+)`));
  return m ? m[1].trim().split(/\s+/) : [];
};

const manquants: string[] = [];
for (const [fournisseur, parType] of Object.entries(DOMAINES)) {
  for (const [type, nom] of [
    ["script", "script-src"],
    ["connect", "connect-src"],
    ["img", "img-src"],
  ] as const) {
    const autorises = directive(nom);
    for (const domaine of parType[type]) {
      if (!autorises.includes(domaine)) manquants.push(`${fournisseur} : ${domaine} absent de ${nom}`);
    }
  }
}
if (manquants.length) {
  console.error(`CSP du Caddyfile incomplète :\n- ${manquants.join("\n- ")}`);
  process.exit(1);
}
console.log("CSP du Caddyfile : tous les domaines des balises sont autorisés.");
