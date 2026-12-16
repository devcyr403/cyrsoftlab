/**
 * Exporte les textes d'origine du site vers l'API (apps/api/contenus/textes_par_defaut.json).
 *   pnpm contenus:export     écrit le fichier
 *   pnpm contenus:verifier   échoue si le fichier n'est plus à jour (CI)
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { aplatir } from "../lib/contenus";

const cible = path.join(import.meta.dirname, "../../api/contenus/textes_par_defaut.json");
const contenu = `${JSON.stringify(aplatir(), null, 2)}\n`;

if (process.argv.includes("--verifier")) {
  let actuel = "";
  try {
    actuel = readFileSync(cible, "utf8");
  } catch {
    // fichier absent : traité comme périmé
  }
  if (actuel !== contenu) {
    console.error("Textes d'origine modifiés : lancer `pnpm --filter @cyrsoftlab/web contenus:export` et versionner le fichier.");
    process.exit(1);
  }
  console.log("Textes d'origine à jour.");
} else {
  writeFileSync(cible, contenu);
  console.log(`${aplatir().length} textes exportés vers ${path.relative(process.cwd(), cible)}.`);
}
