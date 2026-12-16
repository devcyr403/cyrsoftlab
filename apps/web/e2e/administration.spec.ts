import { expect, test } from "@playwright/test";

/**
 * Une modification enregistrée dans l'admin apparaît sur le site sans redéploiement :
 * enregistrement → signal Django → tâche Celery → POST /interne/revalider → page relue.
 * Demande un compte administrateur sans 2FA (E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD), comme en CI.
 */
const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";
const CONTACT = "contact-demo@exemple.tg";

test.describe("Administration du site", () => {
  // Une seule fiche partagée : un seul navigateur suffit et évite les écritures concurrentes.
  test.skip(({ browserName, isMobile }) => browserName !== "chromium" || isMobile, "Chrome ordinateur seulement");
  test.skip(!EMAIL || !PASSWORD, "E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD absents");

  async function enregistrerEmail(page: import("@playwright/test").Page, valeur: string) {
    await page.goto(`${API}/admin/contenus/coordonnees/`);
    if (page.url().includes("/login")) {
      await page.locator('input[name="login"]').fill(EMAIL);
      await page.locator('input[name="password"]').fill(PASSWORD);
      await page.locator('input[name="password"]').press("Enter");
      await page.waitForURL(/\/admin\/contenus\/coordonnees\//);
    }
    await page.locator('input[name="email"]').fill(valeur);
    await page.locator('input[name="_save"], button[name="_save"]').first().click();
    await expect(page.getByText("Le site est mis à jour dans quelques secondes")).toBeVisible();
  }

  test("l'adresse e-mail saisie dans l'admin s'affiche dans le pied de page", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    await site.goto("/");
    await expect(site.locator(`a[href="mailto:${CONTACT}"]`)).toHaveCount(0);

    await enregistrerEmail(page, CONTACT);
    try {
      await expect(async () => {
        await site.reload();
        await expect(site.locator(`footer a[href="mailto:${CONTACT}"]`)).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
      await site.goto("/mentions-legales");
      await expect(site.getByText(CONTACT).first()).toBeVisible();
    } finally {
      await enregistrerEmail(page, "");
    }
    await expect(async () => {
      await site.goto("/");
      await expect(site.locator(`a[href="mailto:${CONTACT}"]`)).toHaveCount(0, { timeout: 1_000 });
    }).toPass({ timeout: 30_000 });
  });
});
