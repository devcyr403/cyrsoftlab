import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PAGES, setTheme } from "./helpers";

// axe sur chaque page, dans les deux modes : aucune violation WCAG 2.2 AA.
for (const theme of ["jour", "nuit"] as const) {
  for (const path of PAGES) {
    test(`axe ${path} en mode ${theme}`, async ({ page }) => {
      await setTheme(page, theme);
      // Mouvement réduit : contrôle du contenu dans son état final, sans animation en cours.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual(
        [],
      );
    });
  }
}
