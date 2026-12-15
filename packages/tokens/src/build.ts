import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTailwindCss, buildTokensCss, type Tokens } from "./generate.ts";

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, "../../../design-system/project/tokens.json");
const dist = resolve(here, "../dist");

const tokens = JSON.parse(readFileSync(source, "utf8")) as Tokens;
mkdirSync(dist, { recursive: true });
writeFileSync(resolve(dist, "tokens.css"), buildTokensCss(tokens));
writeFileSync(resolve(dist, "tailwind.css"), buildTailwindCss(tokens));
console.log(`Tokens « ${tokens.name} » v${tokens.version} générés dans ${dist}`);
