import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { setTheme } from "./helpers";

/**
 * Parcours complet de réservation contre la vraie API Django (relayée par Next.js) et Mailpit.
 * En CI, l'API, PostgreSQL, Redis et Mailpit tournent comme services ; en local : `make dev`.
 */
const API = process.env.API_INTERNAL_URL || "http://localhost:8000";
const MAILPIT = process.env.MAILPIT_URL || "http://localhost:8025";

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

interface MailSummary {
  ID: string;
  Subject: string;
  Attachments: number;
}

async function waitForMail(page: Page, to: string, subject: RegExp): Promise<{ summary: MailSummary; text: string }> {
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

test.beforeAll(async ({ request }) => {
  const ok = await request
    .get(`${API}/api/health`)
    .then((r) => r.ok())
    .catch(() => false);
  test.skip(!ok && !process.env.CI, "API Django absente : lancer `make dev` pour ce test.");
});

for (const theme of ["nuit", "jour"] as const) {
  test(`réservation, lien d'e-mail et espace en mode ${theme}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await setTheme(page, theme);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const email = `e2e-${theme}-${info.project.name}-${Date.now()}@exemple.tg`;

    // 1. Adresse e-mail puis code reçu.
    await page.goto("/reserver");
    await expect(page.getByRole("heading", { name: "Où pouvons-nous vous écrire ?" })).toBeVisible();
    await axe(page);
    await page.getByLabel("Votre adresse e-mail").fill(email);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    await expect(page.getByRole("heading", { name: "Entrez le code reçu" })).toBeVisible();
    await axe(page);
    const { text: codeMail } = await waitForMail(page, email, /code de connexion/);
    const code = codeMail.match(/CyrSoftLab : (\d{6})/)?.[1] ?? "";
    await page.getByLabel("Chiffre 1 sur 6").fill(code);

    // 2. Projet et format.
    await expect(page.getByRole("heading", { name: "Parlez-nous de votre projet" })).toBeVisible();
    await page.getByLabel("Votre nom").fill("Visiteur [DÉMO]");
    await page.getByLabel("Votre projet en quelques mots").fill("[DÉMO] Test automatique du parcours.");
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByRole("button", { name: /Visioconférence/ }).click();
    await page.getByRole("button", { name: "Choisir un créneau" }).click();

    // 3. Créneau : un jour différent par test lancé en parallèle. Jamais le premier jour proposé :
    // le soir, demain matin tombe à moins de 12 h et ne se modifie plus (limite des règles de réservation).
    const days = page.getByRole("group", { name: "Jour" }).getByRole("button");
    await expect(days.first()).toBeVisible();
    const offset = 1 + ((info.parallelIndex * 2 + (theme === "jour" ? 1 : 0)) % ((await days.count()) - 1));
    await days.nth(offset).click();
    const slots = page.getByRole("group", { name: "Créneaux disponibles" }).getByRole("button");
    await slots.first().click();
    await axe(page);
    await page.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect(page.getByRole("heading", { name: "C’est réservé." })).toBeVisible();
    await axe(page);

    // 4. E-mail de confirmation avec invitation .ics et lien signé.
    const { summary, text } = await waitForMail(page, email, /rendez-vous est confirmé/);
    expect(summary.Attachments).toBe(1);
    const link = text.match(/https?:\/\/\S+\/rendez-vous\/\S+/)?.[0] ?? "";
    expect(link).not.toBe("");

    // 5. Report depuis le lien de l'e-mail.
    await page.goto(new URL(link).pathname);
    await expect(page.getByRole("heading", { name: "Visioconférence" })).toBeVisible();
    await axe(page);
    await page.getByRole("button", { name: "Modifier" }).click();
    await page.getByRole("group", { name: "Jour" }).getByRole("button").nth(offset).click();
    await page.getByRole("group", { name: "Créneaux disponibles" }).getByRole("button").nth(1).click();
    await page.getByRole("button", { name: "Confirmer le nouveau créneau" }).click();
    await expect(page.getByText("Reporté")).toBeVisible();
    await waitForMail(page, email, /rendez-vous a changé/);

    // 6. Annulation depuis l'espace (session ouverte au moment du code).
    await page.goto("/mon-espace");
    await expect(page.getByRole("heading", { name: "À venir" })).toBeVisible();
    await axe(page);
    await page.getByRole("button", { name: "Annuler le rendez-vous" }).click();
    await page.getByLabel("Motif (facultatif)").fill("Test automatique");
    await page.getByRole("button", { name: "Confirmer l’annulation" }).click();
    await expect(page.getByRole("heading", { name: "Passés et annulés" })).toBeVisible();
    await expect(page.getByText("Aucun rendez-vous prévu.")).toBeVisible();
    await waitForMail(page, email, /rendez-vous est annulé/);

    // 7. Vos données : téléchargement, puis demande de suppression (l'équipe est prévenue).
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Télécharger mes données" }).click();
    const fichier = await download;
    expect(fichier.suggestedFilename()).toBe("cyrsoftlab-mes-donnees.json");
    await page.getByRole("button", { name: "Demander la suppression de mon compte" }).click();
    await axe(page);
    await page.getByRole("button", { name: "Confirmer la demande" }).click();
    await expect(page.getByText(/Demande de suppression envoyée le/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Demande de suppression envoyée le/)).toBeVisible();
  });
}

test("lien d'e-mail invalide", async ({ page }) => {
  await page.goto("/rendez-vous/faux-jeton");
  await expect(page.getByText("Ce lien ne correspond à aucun rendez-vous.")).toBeVisible();
});
