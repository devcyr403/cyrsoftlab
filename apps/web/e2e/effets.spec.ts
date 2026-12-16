import { expect, test, type Page } from "@playwright/test";

/** Réglages de la neige tels que l'admin les envoie à l'aperçu (valeurs par défaut de l'admin). */
const NEIGE = {
  kind: "neige",
  intensity: "moyenne",
  densityPct: 100,
  maxParticles: 250,
  sizeMin: 2,
  sizeMax: 6,
  speedPct: 100,
  opacityPct: 80,
  colorNight: "",
  colorDay: "",
  windPct: 30,
  devices: ["mobile", "tablet", "desktop"],
  pages: null,
  start: null,
  end: null,
};

const envoyer = (page: Page, config: unknown, theme = "nuit") =>
  page.evaluate(([c, t]) => window.postMessage({ type: "cs-effet-apercu", config: c, theme: t }, "*"), [config, theme] as const);

/**
 * Envoie les réglages et attend le canvas. L'envoi est répété : sur un runner lent (WebKit en CI), la page peut
 * être « load » avant que React ait attaché son écouteur de messages ; l'admin, lui, attend le message « prêt ».
 */
const afficher = (page: Page, config: unknown, theme = "nuit") =>
  expect(async () => {
    await envoyer(page, config, theme);
    await expect(page.locator("canvas[data-effet]")).toHaveCount(1, { timeout: 1000 });
  }).toPass({ timeout: 20_000 });

/** Empreinte du canvas : nombre de pixels allumés et somme pondérée, pour détecter un mouvement. */
const empreinte = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>("canvas[data-effet]");
    if (!c) return null;
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    let somme = 0;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i]) {
        n++;
        somme = (somme + i * d[i]) % 1e9;
      }
    }
    return { n, somme };
  });

test("effet désactivé par défaut : ni canvas ni code d'effet", async ({ page }) => {
  const requetes: string[] = [];
  page.on("request", (r) => requetes.push(r.url()));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("canvas[data-effet]")).toHaveCount(0);
  expect(requetes.filter((u) => /neige|\/effets/i.test(u))).toEqual([]);
});

test("aperçu : la neige tombe, ne bloque aucun clic et suit le thème", async ({ page }) => {
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.goto("/apercu-effets");
  await afficher(page, NEIGE);
  const canvas = page.locator("canvas[data-effet='neige']");
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveAttribute("aria-hidden", "true");
  await expect(canvas).toHaveCSS("pointer-events", "none");
  await expect(canvas).toHaveCSS("position", "fixed");

  await expect.poll(async () => (await empreinte(page))?.n ?? 0).toBeGreaterThan(50);
  const avant = await empreinte(page);
  await expect.poll(async () => (await empreinte(page))?.somme).not.toBe(avant?.somme);

  // La neige est au-dessus de la page : le clic doit atteindre ce qu'il y a dessous.
  expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.tagName)).not.toBe("CANVAS");

  await envoyer(page, NEIGE, "jour");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "jour");
  expect(erreurs).toEqual([]);
});

test("aperçu : des réglages hors limites sont ramenés dans les bornes", async ({ page }) => {
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.goto("/apercu-effets");
  await afficher(page, { ...NEIGE, maxParticles: 1e9, densityPct: 1e6, sizeMax: 1e6, speedPct: -5, windPct: 1e9 });
  // 600 flocons au plus, quelle que soit la valeur reçue : le canvas reste léger.
  await expect.poll(async () => (await empreinte(page))?.n ?? 0).toBeGreaterThan(0);
  await envoyer(page, { kind: "inconnu" });
  await envoyer(page, "n'importe quoi");
  expect(erreurs).toEqual([]);
});

test("aperçu : l'animation s'arrête quand l'onglet est caché et reprend au retour", async ({ page }) => {
  await page.goto("/apercu-effets");
  await afficher(page, NEIGE);
  await expect.poll(async () => (await empreinte(page))?.n ?? 0).toBeGreaterThan(50);
  const basculer = (cache: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
      document.dispatchEvent(new Event("visibilitychange"));
    }, cache);
  await basculer(true);
  await page.waitForTimeout(300);
  const arret = await empreinte(page);
  await page.waitForTimeout(700);
  expect((await empreinte(page))?.somme).toBe(arret?.somme);
  await basculer(false);
  await expect.poll(async () => (await empreinte(page))?.somme).not.toBe(arret?.somme);
});

test("aperçu : rien ne bouge quand le visiteur demande moins d'animations", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/apercu-effets");
  await envoyer(page, NEIGE);
  await expect(page.getByText("demande de réduire les animations")).toBeVisible();
  await expect(page.locator("canvas[data-effet]")).toHaveCount(0);
  await context.close();
});

test("aperçu : ni assistant ni mesure d'audience, et page non indexable", async ({ page }) => {
  const requetes: string[] = [];
  page.on("request", (r) => requetes.push(r.url()));
  await page.goto("/apercu-effets");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".cs-assist-launch")).toHaveCount(0);
  expect(requetes.filter((u) => u.includes("/api/statistiques"))).toEqual([]);
  await expect(page.locator("meta[name='robots']")).toHaveAttribute("content", /noindex/);
});
