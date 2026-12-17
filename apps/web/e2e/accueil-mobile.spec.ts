import { expect, test } from "@playwright/test";

/**
 * Accueil sur mobile (lot 9) : une seule couche fixe en bas d'écran, téléphone-prototype lisible,
 * sélecteurs sur une seule ligne. Les tests mobiles ne tournent que sur les projets « mobile » et « iphone ».
 */
test.describe("accueil mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "Projets mobiles seulement.");

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("l'avatar de la barre du bas remplace la pastille et rend le focus à la fermeture", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".cs-assist-launch")).toBeHidden();
    const avatar = page.getByRole("button", { name: "Ouvrir l’assistant" });
    await expect(avatar).toBeVisible();
    await avatar.click();
    await expect(page.getByRole("dialog", { name: "Assistant CyrSoftLab" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(avatar).toBeFocused();
  });

  test("dans l'atelier, la barre résume le plan et porte « Emporter mon plan »", async ({ page }) => {
    await page.goto("/");
    await page.locator("#etabli-travail").scrollIntoViewIfNeeded();
    await page.locator(".cs-tools").scrollIntoViewIfNeeded();
    const barre = page.getByRole("region", { name: "Votre plan" });
    await expect(barre).toBeVisible();
    await expect(barre).toContainText("1 outil");
    await expect(barre.getByRole("link", { name: "Emporter mon plan" })).toBeVisible();
    await expect(barre.getByRole("button", { name: "Ouvrir l’assistant" })).toBeVisible();
    // Une seule couche fixe : rien d'autre n'est fixé en bas d'écran (la neige, si elle est active, reste dessous).
    const fixes = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((el) => getComputedStyle(el).position === "fixed" && el.getClientRects().length > 0)
        .filter((el) => !(el instanceof HTMLCanvasElement) && el.getBoundingClientRect().bottom > window.innerHeight - 120)
        .map((el) => el.className),
    );
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toContain("cs-mobilebar");
  });

  test("les sélecteurs tiennent sur une ligne et le téléphone est lisible", async ({ page }) => {
    await page.goto("/");
    for (const nom of ["Votre métier", "Situation"]) {
      const options = page.getByRole("group", { name: nom }).getByRole("button");
      const hauts = await options.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(new Set(hauts).size, `options de « ${nom} » sur une seule ligne`).toBe(1);
    }
    // Plus de réduction par `zoom` : le texte de l'écran garde sa taille.
    const ecran = await page.locator("#etabli .cs-screen--app .cs-screen__row").first().evaluate((el) => ({
      taille: parseFloat(getComputedStyle(el).fontSize),
      largeur: el.getBoundingClientRect().width,
      zoom: getComputedStyle(el.closest(".cs-device__hinge")!).getPropertyValue("zoom"),
    }));
    expect(ecran.taille).toBeGreaterThanOrEqual(14);
    expect(ecran.largeur).toBeGreaterThan(150);
    expect(["1", "normal", ""]).toContain(ecran.zoom);
    // Le rail se fait glisser et reste accessible au clavier.
    await expect(page.getByRole("group", { name: /Écrans du prototype/ }).first()).toHaveAttribute("tabindex", "0");
  });

  test("aucun débordement horizontal de la page", async ({ page }) => {
    await page.goto("/");
    const { scroll, vue } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, vue: window.innerWidth }));
    expect(scroll).toBeLessThanOrEqual(vue);
  });
});

test.describe("accueil ordinateur", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, "Ordinateur seulement.");

  test("le dock « Votre plan » n'apparaît que lorsque la zone de travail occupe l'écran", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const dock = page.locator("#plan-dock");
    await expect(dock).toHaveClass(/cs-dock--hidden/);
    await page.locator(".cs-tools").scrollIntoViewIfNeeded();
    await expect(dock).not.toHaveClass(/cs-dock--hidden/);
  });
});
