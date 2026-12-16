import type { Page } from "@playwright/test";

export const PAGES = [
  "/",
  "/solutions/restauration",
  "/solutions/evenementiel",
  "/solutions/commerce",
  "/solutions/services",
  "/reserver",
  "/mon-espace",
  "/mentions-legales",
  "/confidentialite",
];

/** Fixe le mode Jour ou Nuit avant le premier chargement, comme un choix déjà enregistré. */
export async function setTheme(page: Page, theme: "jour" | "nuit") {
  await page.addInitScript((t) => {
    if (!localStorage.getItem("cs-theme")) localStorage.setItem("cs-theme", t);
  }, theme);
}

const MAILPIT = process.env.MAILPIT_URL || "http://localhost:8025";

export interface MailSummary {
  ID: string;
  Subject: string;
  Attachments: number;
}

/** Attend un e-mail dans Mailpit (recherche sur le destinataire, puis sur l'objet). */
export async function waitForMail(
  page: Page,
  to: string,
  subject: RegExp,
): Promise<{ summary: MailSummary; text: string }> {
  for (let i = 0; i < 40; i++) {
    const res = await page.request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await res.json()) as { messages: MailSummary[] };
    const found = messages.find((m) => subject.test(m.Subject));
    if (found) {
      const full = (await (await page.request.get(`${MAILPIT}/api/v1/message/${found.ID}`)).json()) as { Text: string };
      return { summary: found, text: full.Text };
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`Aucun e-mail « ${subject} » pour ${to}`);
}
