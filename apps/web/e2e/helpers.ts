import type { Page } from "@playwright/test";

export const PAGES = [
  "/",
  "/solutions/restauration",
  "/solutions/evenementiel",
  "/solutions/commerce",
  "/solutions/services",
  "/reserver",
  "/mentions-legales",
  "/confidentialite",
];

/** Fixe le mode Jour ou Nuit avant le premier chargement, comme un choix déjà enregistré. */
export async function setTheme(page: Page, theme: "jour" | "nuit") {
  await page.addInitScript((t) => {
    if (!localStorage.getItem("cs-theme")) localStorage.setItem("cs-theme", t);
  }, theme);
}
