/**
 * Transforme design-system/project/tokens.json en deux feuilles CSS :
 * - tokens.css   : variables CSS (Nuit par défaut, Jour sur [data-theme="jour"]) et styles de texte ;
 * - tailwind.css : thème Tailwind v4 qui expose ces variables comme utilitaires.
 *
 * Aucune valeur n'est écrite ici : tout vient du fichier de tokens.
 */

export type ThemeId = string;
type Themed = Record<ThemeId, string>;

interface NamedToken<V> {
  name: string;
  value: V;
  usage?: string;
}

interface TypeStyle {
  name: string;
  fontSize: string;
  lineHeight: number;
  fontWeight: number;
  letterSpacing?: string;
  opticalSize?: number;
  usage?: string;
}

export interface Tokens {
  name: string;
  version: number;
  color: { themes: { id: ThemeId; name: string }[]; tokens: NamedToken<Themed>[] };
  type: {
    families: Record<string, string>;
    groups: { name: string; family: string; styles: TypeStyle[] }[];
  };
  spacing: { tokens: NamedToken<string>[] };
  radius: { tokens: NamedToken<string>[] };
  shadow: { tokens: NamedToken<Themed>[] };
  gradient: { tokens: NamedToken<string>[] };
  blur: { tokens: NamedToken<string>[] };
  duration: { tokens: NamedToken<string>[] };
  easing: { tokens: NamedToken<string>[] };
}

/** Thème appliqué sur :root quand aucun choix n'est fait. */
export const DEFAULT_THEME = "nuit";

/**
 * Les familles de polices exposent un crochet `--cs-font-<famille>` : le site y branche
 * la police auto-hébergée par next/font, sans changer le nom de la variable du design system.
 */
function familyWithHook(id: string, stack: string): string {
  const parts = stack.split(",").map((p) => p.trim());
  const [first, ...rest] = parts;
  return [`var(--cs-font-${id}, ${first})`, ...rest].join(", ");
}

const decl = (name: string, value: string) => `  --${name}: ${value};`;

/** Taille mobile lue dans l'usage du style, par exemple « 60px sous 768px ». */
export function mobileSize(style: TypeStyle): { size: string; breakpoint: string } | null {
  const m = style.usage?.match(/(\d+px) sous (\d+px)/);
  return m && m[1] && m[2] ? { size: m[1], breakpoint: m[2] } : null;
}

function themedBlock(t: Tokens, theme: ThemeId): string[] {
  const lines: string[] = [];
  for (const tok of [...t.color.tokens, ...t.shadow.tokens]) {
    const v = tok.value[theme];
    if (v === undefined) throw new Error(`Token « ${tok.name} » sans valeur pour le thème « ${theme} »`);
    lines.push(decl(tok.name, v));
  }
  return lines;
}

export function buildTokensCss(t: Tokens): string {
  const themes = t.color.themes.map((th) => th.id);
  if (!themes.includes(DEFAULT_THEME)) throw new Error(`Thème par défaut « ${DEFAULT_THEME} » absent`);

  const out: string[] = [
    `/* ${t.name} — tokens v${t.version}. Fichier généré par @cyrsoftlab/tokens : ne pas modifier à la main. */`,
    "",
    `:root, [data-theme="${DEFAULT_THEME}"] {`,
    `  color-scheme: dark;`,
    ...themedBlock(t, DEFAULT_THEME),
    "}",
  ];
  for (const th of themes.filter((id) => id !== DEFAULT_THEME)) {
    out.push("", `[data-theme="${th}"] {`, `  color-scheme: light;`, ...themedBlock(t, th), "}");
  }

  out.push("", ":root {");
  for (const group of [t.spacing, t.radius, t.gradient, t.blur, t.duration, t.easing]) {
    for (const tok of group.tokens) out.push(decl(tok.name, tok.value));
  }
  for (const [id, stack] of Object.entries(t.type.families)) out.push(decl(`font-${id}`, familyWithHook(id, stack)));
  out.push("}");

  const media = new Map<string, string[]>();
  for (const group of t.type.groups) {
    for (const s of group.styles) {
      const props = [
        `font-family: var(--font-${group.family})`,
        `font-size: ${s.fontSize}`,
        `line-height: ${s.lineHeight}`,
        `font-weight: ${s.fontWeight}`,
      ];
      if (s.letterSpacing) props.push(`letter-spacing: ${s.letterSpacing}`);
      if (s.opticalSize) props.push(`font-variation-settings: 'opsz' ${s.opticalSize}`);
      out.push("", `.${s.name} { ${props.join("; ")}; }`);
      const mob = mobileSize(s);
      if (mob) {
        const rules = media.get(mob.breakpoint) ?? [];
        rules.push(`  .${s.name} { font-size: ${mob.size}; }`);
        media.set(mob.breakpoint, rules);
      }
    }
  }
  for (const [bp, rules] of media) {
    const max = `${parseInt(bp, 10) - 0.02}px`;
    out.push("", `@media (max-width: ${max}) {`, ...rules, "}");
  }
  return out.join("\n") + "\n";
}

/** Plus grand diviseur commun des espacements : la base de la grille (4px). */
function spacingBase(t: Tokens): number {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  return t.spacing.tokens.map((s) => parseInt(s.value, 10)).reduce(gcd);
}

export function buildTailwindCss(t: Tokens): string {
  const out: string[] = [
    `/* ${t.name} — thème Tailwind v4. Fichier généré par @cyrsoftlab/tokens : ne pas modifier à la main. */`,
    `/* Les couleurs par défaut de Tailwind sont retirées : seules celles du design system existent. */`,
    "",
    "@theme {",
    "  --color-*: initial;",
    "  --radius-*: initial;",
    "  --shadow-*: initial;",
    "  --font-*: initial;",
    `  --spacing: ${spacingBase(t)}px;`,
    "}",
    "",
    "/* reference : Tailwind n'émet pas ces variables (pas de cycle --x: var(--x)) ; les utilitaires lisent celles de tokens.css. */",
    "@theme inline reference {",
  ];
  out.push("  --color-transparent: transparent;", "  --color-current: currentColor;");
  for (const tok of t.color.tokens) out.push(decl(`color-${tok.name}`, `var(--${tok.name})`));
  for (const tok of t.radius.tokens) out.push(decl(tok.name, `var(--${tok.name})`));
  for (const tok of t.shadow.tokens) out.push(decl(tok.name, `var(--${tok.name})`));
  for (const id of Object.keys(t.type.families)) out.push(decl(`font-${id}`, `var(--font-${id})`));
  for (const tok of t.easing.tokens) out.push(decl(tok.name, `var(--${tok.name})`));
  out.push("}");
  return out.join("\n") + "\n";
}
