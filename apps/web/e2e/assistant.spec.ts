import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { setTheme } from "./helpers";

/**
 * Panneau de l'assistant en mode guidé (aucune clé de modèle en test), contre la vraie API Django.
 * Parcours de la maquette : métier, WhatsApp, proposition, équipe ; clavier et axe dans les deux modes.
 */
const API = process.env.API_INTERNAL_URL || "http://localhost:8000";

test.beforeAll(async ({ request }) => {
  const ok = await request
    .get(`${API}/api/health`)
    .then((r) => r.ok())
    .catch(() => false);
  test.skip(!ok && !process.env.CI, "API Django absente : lancer `make dev` pour ce test.");
});

for (const theme of ["nuit", "jour"] as const) {
  test(`assistant guidé en mode ${theme}`, async ({ page }) => {
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/solutions/restauration");

    const launcher = page.getByRole("button", { name: "Assistant", exact: true });
    await launcher.click();
    const panel = page.getByRole("dialog", { name: "Assistant CyrSoftLab" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Je suis un assistant automatique.")).toBeVisible();
    // Mode guidé : pas de point « En ligne », pas de champ libre.
    await expect(panel.getByText("En ligne")).toHaveCount(0);
    await expect(panel.getByRole("textbox")).toHaveCount(0);

    await panel.getByRole("button", { name: "Restaurant", exact: true }).click();
    await panel.getByRole("button", { name: "Oui, beaucoup" }).click();
    await expect(panel.getByText("Commande et paiement + réponses WhatsApp")).toBeVisible();
    await expect(panel.getByRole("link", { name: "Choisir un créneau" })).toHaveAttribute("href", "/reserver");

    const results = await new AxeBuilder({ page })
      .include("#cs-assistant")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

    await panel.getByRole("button", { name: "Parler à un humain maintenant" }).click();
    await expect(panel.getByText("L’équipe est prévenue", { exact: true })).toBeVisible();

    // La conversation reprend après rechargement (jeton gardé dans l'onglet).
    await page.reload();
    await page.getByRole("button", { name: "Assistant", exact: true }).click();
    await expect(page.getByRole("dialog").getByText("Oui, beaucoup")).toBeVisible();

    // Échap referme le panneau et rend le focus au bouton d'ouverture.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("button", { name: "Assistant", exact: true })).toBeFocused();
  });
}

test("« Parler à l’assistant » de la conclusion ouvre le panneau", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#conclusion");
  await page.getByRole("button", { name: "Parler à l’assistant" }).click();
  await expect(page.getByRole("dialog", { name: "Assistant CyrSoftLab" })).toBeVisible();
});
