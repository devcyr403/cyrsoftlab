import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildTailwindCss, buildTokensCss, type Tokens } from "../src/generate.ts";

const here = dirname(fileURLToPath(import.meta.url));
const ds = resolve(here, "../../../design-system/project");
const tokens = JSON.parse(readFileSync(resolve(ds, "tokens.json"), "utf8")) as Tokens;

/** Extrait les déclarations `--nom: valeur;` d'un bloc de sélecteur. */
function block(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `bloc ${selector} introuvable`);
  const body = css.slice(start, css.indexOf("}", start));
  return new Map([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

test("les couleurs générées sont celles de tokens.css du design system, dans les deux modes", () => {
  const ref = readFileSync(resolve(ds, "tokens.css"), "utf8");
  const gen = buildTokensCss(tokens);
  for (const sel of [':root, [data-theme="nuit"]', '[data-theme="jour"]']) {
    const expected = block(ref, sel);
    const actual = block(gen, sel);
    for (const [name, value] of expected) assert.equal(actual.get(name), value, `${sel} --${name}`);
  }
});

test("une couleur changée dans tokens.json change la sortie", () => {
  const copy = structuredClone(tokens);
  const ember = copy.color.tokens.find((t) => t.name === "ember");
  assert.ok(ember);
  ember.value.nuit = "#123456";
  assert.match(buildTokensCss(copy), /--ember: #123456;/);
});

test("le thème Tailwind expose chaque couleur sans palette par défaut", () => {
  const tw = buildTailwindCss(tokens);
  assert.match(tw, /--color-\*: initial;/);
  for (const t of tokens.color.tokens) assert.match(tw, new RegExp(`--color-${t.name}: var\\(--${t.name}\\);`));
});

test("les tailles mobiles des titres sont générées", () => {
  const css = buildTokensCss(tokens);
  assert.match(css, /@media \(max-width: 767\.98px\)[\s\S]*\.display-xl \{ font-size: 60px; \}/);
});
