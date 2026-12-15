import { expect, test } from "@playwright/test";
import { setTheme } from "./helpers";

test("bascule Jour/Nuit, retenue après rechargement", async ({ page }) => {
  await setTheme(page, "nuit");
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "nuit");
  await page.getByRole("button", { name: /Jour/ }).click();
  await expect(html).toHaveAttribute("data-theme", "jour");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "jour");
});

test("établi : métier, ajout et retrait d'outils, plan retenu", async ({ page }) => {
  await page.goto("/#etabli");
  const dock = page.getByRole("region", { name: "Votre plan" });
  await page.getByRole("group", { name: "Votre métier" }).getByRole("button", { name: "Boutique" }).click();
  // Le dock apparaît quand la zone de travail occupe l'écran.
  await page.locator(".cs-tools").scrollIntoViewIfNeeded();
  await expect(dock).toContainText("Ajoutez un outil pour commencer");

  const shop = page.locator(".cs-tool", { hasText: "Boutique en ligne" });
  await shop.click();
  await expect(shop).toHaveAttribute("aria-pressed", "true");
  await expect(shop).toContainText("Ajouté");
  await expect(dock).toContainText("1 outil");

  const pay = page.locator(".cs-tool", { hasText: "Paiement mobile" });
  await pay.click();
  await expect(dock).toContainText("2 outils");
  await pay.click();
  await expect(pay).toHaveAttribute("aria-pressed", "false");
  await expect(dock).toContainText("1 outil");

  await page.reload();
  await expect(page.getByRole("group", { name: "Votre métier" }).getByRole("button", { name: "Boutique" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".cs-tool", { hasText: "Boutique en ligne" })).toHaveAttribute("aria-pressed", "true");
});

test("#version-legere force la version légère", async ({ page }) => {
  await page.goto("/#version-legere");
  await page.waitForTimeout(1500);
  await expect(page.locator("#ouverture-scene canvas")).toHaveCount(0);
  await expect(page.locator("#ouverture-scene figure")).toBeVisible();
});

test("mouvement réduit : aucune 3D, aucune animation, pas de défilement doux", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // WebKit mobile ne simule pas la molette : défilement direct sur tactile.
  if (isMobile) await page.evaluate(() => window.scrollBy(0, 600));
  else await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1500);
  await expect(page.locator("#ouverture-scene canvas")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/lenis/);
  const anim = await page.locator(".cs-forge-word").first().evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe("none");
});

test("navigation clavier : lien d'évitement puis outil activé au clavier", async ({ page, isMobile, browserName }) => {
  test.skip(isMobile, "navigation au clavier testée sur ordinateur");
  await page.goto("/");
  // Safari ne place le focus sur les liens qu'avec Option+Tab (réglage par défaut de macOS).
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  const skip = page.getByRole("link", { name: "Aller au contenu" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenu$/);

  const tool = page.locator(".cs-tool").first();
  await tool.focus();
  const before = await tool.getAttribute("aria-pressed");
  await page.keyboard.press("Space");
  await expect(tool).not.toHaveAttribute("aria-pressed", before ?? "");
});

test("une solution inconnue répond 404", async ({ request }) => {
  expect((await request.get("/solutions/inconnue")).status()).toBe(404);
  expect((await request.get("/solutions/services")).status()).toBe(200);
});
