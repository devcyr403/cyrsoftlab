import { expect, test, type Page } from "@playwright/test";

type Sent = { name: string; path: string; detail: string };

/**
 * Relève les étapes du parcours envoyées par sendBeacon, sans dépendre de l'API.
 * WebKit ne transmet pas le corps des beacons à page.route : on lit donc le Blob
 * dans la page, avant l'envoi, et l'API est simulée par une réponse 204.
 */
async function collect(page: Page): Promise<Sent[]> {
  const sent: Sent[] = [];
  await page.exposeFunction("__releverEtape", (body: string) => sent.push(JSON.parse(body) as Sent));
  await page.addInitScript(() => {
    const original = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => {
      if (String(url).includes("/api/statistiques/evenements") && data instanceof Blob) {
        void data.text().then((t) => (window as unknown as { __releverEtape: (b: string) => void }).__releverEtape(t));
      }
      return original(url, data);
    };
  });
  await page.route("**/api/statistiques/evenements", (route) => route.fulfill({ status: 204 }));
  return sent;
}

test("une visite par onglet, et la solution consultée", async ({ page }) => {
  const sent = await collect(page);
  await page.goto("/solutions/restauration");
  await expect.poll(() => sent.map((e) => e.name).sort()).toEqual(["solution", "visite"]);
  expect(sent.find((e) => e.name === "solution")).toMatchObject({ path: "/solutions/restauration", detail: "restauration" });
  expect(sent.find((e) => e.name === "visite")?.path).toBe("/solutions/restauration");

  // Deuxième page du même onglet : pas de nouvelle visite.
  await page.goto("/solutions/commerce");
  await expect.poll(() => sent.filter((e) => e.name === "solution").length).toBe(2);
  expect(sent.filter((e) => e.name === "visite")).toHaveLength(1);
});

test("premier usage de l'établi compté une fois", async ({ page }) => {
  const sent = await collect(page);
  await page.goto("/");
  const tools = page.locator("#etabli button.cs-tool");
  await tools.first().scrollIntoViewIfNeeded();
  await tools.first().click();
  await tools.nth(1).click();
  await expect.poll(() => sent.filter((e) => e.name === "etabli").length).toBe(1);
  await page.waitForTimeout(300);
  expect(sent.filter((e) => e.name === "etabli")).toHaveLength(1);
});

test("réservation commencée à la demande du code", async ({ page }) => {
  const sent = await collect(page);
  // Le code est demandé à l'API : réponses simulées pour rester indépendant du serveur.
  await page.route("**/api/comptes/preparer", (route) => route.fulfill({ status: 204 }));
  await page.route("**/api/comptes/moi", (route) => route.fulfill({ json: null }));
  await page.route("**/api/comptes/csrf", (route) => route.fulfill({ status: 204 }));
  await page.route("**/api/comptes/browser/v1/auth/code/request", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ status: 401, data: { flows: [] } }) }),
  );
  await page.goto("/reserver");
  // Sur un mobile lent, le clic peut précéder l'hydratation de React : on recommence alors la saisie.
  await expect(async () => {
    await page.getByLabel(/adresse e-mail/i).fill("visiteur@exemple.tg");
    await page.getByRole("button", { name: /recevoir mon code/i }).click();
    await expect.poll(() => sent.some((e) => e.name === "reservation_debut"), { timeout: 2000 }).toBe(true);
  }).toPass({ timeout: 15000 });
});
