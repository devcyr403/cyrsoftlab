import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { waitForMail } from "./helpers";

/**
 * Suivi marketing : l'administrateur configure les balises dans l'admin, le site les charge avec l'accord du
 * visiteur et elles cessent de se déclencher une fois désactivées. Les scripts des fournisseurs sont remplacés
 * par un faux fichier vide : on lit les files d'attente des balises (fbq.queue, dataLayer, ttq).
 * Demande E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD (comme administration.spec.ts) et, pour la conversion, Mailpit.
 * La fiche est unique et lue par toutes les pages : ce fichier tourne seul, dans le projet « suivi » de
 * playwright.config.ts (Chrome ordinateur), après tous les autres projets. Pour le lancer sans eux :
 * `pnpm --filter @cyrsoftlab/web exec playwright test --project=suivi --no-deps`.
 * Le dernier scénario vide la fiche (et afterAll la vide si la série s'est arrêtée avant).
 */
const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";

const ID = {
  meta: "1234567890123456",
  ga4: "G-TESTE12345",
  ads: "AW-123456789",
  libelle: "AbC_dEf-123",
  tiktok: "C1A2B3C4D5E6F7G8H9",
};
const FOURNISSEURS = /connect\.facebook\.net|googletagmanager\.com|analytics\.tiktok\.com/;
const TOUT_ACTIF = {
  meta_actif: true,
  meta_pixel_id: ID.meta,
  ga4_actif: true,
  ga4_mesure_id: ID.ga4,
  ads_actif: true,
  ads_conversion_id: ID.ads,
  ads_libelle: ID.libelle,
  tiktok_actif: true,
  tiktok_pixel_id: ID.tiktok,
};
// Titre du bandeau quand Google Analytics est configuré (sinon « Cookies publicitaires »).
const BANDEAU = "Cookies et mesure d’audience";
const AUCUN_APPEL = { meta: null, google: null, tiktok: null, tiktokIds: null };

type Valeurs = Record<string, string | boolean>;

async function configurer(admin: Page, valeurs: Valeurs) {
  await admin.goto(`${API}/admin/contenus/suivimarketing/`);
  if (admin.url().includes("/login")) {
    await admin.locator('input[name="login"]').fill(EMAIL);
    await admin.locator('input[name="password"]').fill(PASSWORD);
    await admin.locator('input[name="password"]').press("Enter");
    await admin.waitForURL(/\/admin\/contenus\/suivimarketing\//);
  }
  // Interrupteurs d'Unfold : le dernier peut passer sous la barre d'enregistrement collante, un clic y
  // atterrirait. La case est cochée directement, comme le ferait le clic.
  for (const nom of ["meta_actif", "ga4_actif", "ads_actif", "tiktok_actif"]) {
    await admin
      .locator(`input[name="${nom}"]`)
      .evaluate((el, coche) => ((el as HTMLInputElement).checked = coche), valeurs[nom] === true);
  }
  for (const nom of ["meta_pixel_id", "ga4_mesure_id", "ads_conversion_id", "ads_libelle", "tiktok_pixel_id"]) {
    await admin.locator(`input[name="${nom}"]`).fill(String(valeurs[nom] ?? ""));
  }
  await admin.locator('input[name="_save"], button[name="_save"]').first().click();
  await expect(admin.getByText("Le site est mis à jour dans quelques secondes")).toBeVisible();
}

/**
 * Recharge la page jusqu'à ce que le site reflète la fiche (rafraîchissement par Celery, puis nouvelle lecture).
 * Le bouton « Gérer mes cookies » du pied de page est rendu par le serveur : son absence est fiable dès le
 * chargement, contrairement au bandeau qui n'apparaît qu'après l'hydratation.
 */
async function attendreSite(page: Page, actif: boolean) {
  await expect(async () => {
    await page.goto("/");
    const bouton = page.getByRole("button", { name: "Gérer mes cookies" });
    if (actif) {
      await expect(bouton).toBeVisible({ timeout: 1_000 });
      await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible({ timeout: 2_000 });
    } else {
      await expect(bouton).toHaveCount(0, { timeout: 1_000 });
    }
  }).toPass({ timeout: 40_000 });
}

/** Faux scripts des fournisseurs, statistiques internes simulées et, au besoin, choix déjà enregistré. */
async function preparer(page: Page, choix?: { mesure: boolean; publicite: boolean }) {
  const requetes: string[] = [];
  page.on("request", (r) => {
    if (FOURNISSEURS.test(r.url())) requetes.push(r.url());
  });
  await page.route(FOURNISSEURS, (route) => route.fulfill({ contentType: "application/javascript", body: "/* faux */" }));
  await page.route("**/api/statistiques/evenements", (route) => route.fulfill({ status: 204 }));
  if (choix) {
    // Seulement si aucun choix n'est enregistré : un choix fait pendant le test doit survivre au rechargement.
    await page.addInitScript((c) => {
      if (!localStorage.getItem("cs-consent")) {
        const offre = { mesure: true, publicite: true };
        localStorage.setItem("cs-consent", JSON.stringify({ version: 1, ...c, offre, date: "2026-12-16T00:00:00.000Z" }));
      }
    }, choix);
  }
  return requetes;
}

/** File d'attente de chaque balise, sous forme de tableaux simples. */
const appels = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as {
      fbq?: { queue: ArrayLike<unknown>[] };
      dataLayer?: ArrayLike<unknown>[];
      ttq?: ArrayLike<unknown>[] & { _i?: Record<string, unknown> };
    };
    const liste = (l?: ArrayLike<unknown>[]) => (l ? Array.from(l, (a) => Array.from(a)) : null);
    return {
      meta: liste(w.fbq?.queue),
      google: liste(w.dataLayer),
      tiktok: liste(w.ttq),
      tiktokIds: w.ttq?._i ? Object.keys(w.ttq._i) : null,
    };
  });

/** Les deux boîtes englobantes se recouvrent-elles ? */
async function serecouvrent(a: Locator, b: Locator): Promise<boolean> {
  const [x, y] = [await a.boundingBox(), await b.boundingBox()];
  if (!x || !y) throw new Error("Élément sans boîte englobante");
  return !(x.x + x.width <= y.x || y.x + y.width <= x.x || x.y + x.height <= y.y || y.y + y.height <= x.y);
}

test.describe("Suivi marketing", () => {
  // Une seule fiche partagée : les scénarios l'un après l'autre (projet « suivi », Chrome ordinateur).
  test.describe.configure({ mode: "serial" });
  test.skip(!EMAIL || !PASSWORD, "E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD absents");

  let ficheVide = true;

  // Série interrompue par un échec : la fiche est vidée pour ne pas laisser les balises aux autres tests.
  test.afterAll(async ({ browser }) => {
    if (ficheVide) return;
    const admin = await browser.newPage();
    await configurer(admin, {});
    await admin.close();
  });

  test("l'administrateur enregistre les quatre intégrations", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    ficheVide = false;
    await configurer(page, TOUT_ACTIF);
    await attendreSite(site, true);
  });

  test("sur mobile, le bandeau ne cache ni l'assistant ni la barre « Réserver »", async ({ page }) => {
    await preparer(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const bandeau = page.locator("section[aria-labelledby=cs-consent-titre]");
    // Sur l'accueil, l'assistant est l'avatar de la barre du bas (la pastille n'y est pas affichée).
    const avatar = page.locator(".cs-mobilebar__assist");
    const barre = page.locator(".cs-mobilebar");
    await expect(bandeau).toBeVisible();
    await expect(page.locator(".cs-assist-launch")).toBeHidden();
    await expect(avatar).toBeVisible();
    expect(await serecouvrent(bandeau, avatar)).toBe(false);

    // Hors de l'ouverture, de l'atelier et de la conclusion, la barre porte aussi « Réserver un échange ».
    await expect(async () => {
      await page.locator("#methode").scrollIntoViewIfNeeded();
      await page.evaluate(() => document.getElementById("methode")?.scrollIntoView({ block: "center" }));
      await expect(barre.getByRole("link", { name: "Réserver un échange" })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(bandeau).toBeVisible();
    await expect(avatar).toBeVisible();
    expect(await serecouvrent(bandeau, barre)).toBe(false);
    expect(await serecouvrent(bandeau, avatar)).toBe(false);

    // Sur les autres pages, c'est la pastille « Assistant ».
    await page.goto("/solutions/restauration");
    const pastille = page.locator(".cs-assist-launch");
    await expect(bandeau).toBeVisible();
    await expect(pastille).toBeVisible();
    expect(await serecouvrent(bandeau, pastille)).toBe(false);
  });

  test("sans choix, rien ne se charge ; Refuser garde tout éteint", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);

    await page.getByRole("button", { name: "Tout refuser" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("button", { name: "Gérer mes cookies" })).toBeVisible();
    await page.waitForTimeout(1_000);
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cs-consent") ?? "{}"))).toMatchObject({
      version: 1,
      mesure: false,
      publicite: false,
      offre: { mesure: true, publicite: true },
    });
  });

  test("Tout accepter : chaque balise se charge avec son identifiant et reçoit la page vue", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Tout accepter" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    // GA4 et Google Ads partagent un seul gtag.js : trois scripts pour quatre balises.
    await expect.poll(() => requetes.length).toBe(3);
    expect(requetes.some((u) => u.includes("connect.facebook.net/en_US/fbevents.js"))).toBe(true);
    expect(requetes.some((u) => u.includes(`googletagmanager.com/gtag/js?id=${ID.ga4}`))).toBe(true);
    expect(requetes.some((u) => u.includes(`analytics.tiktok.com/i18n/pixel/events.js?sdkid=${ID.tiktok}`))).toBe(true);

    const a = await appels(page);
    expect(a.meta).toEqual([
      ["init", ID.meta],
      ["track", "PageView"],
    ]);
    // Pas de PageView automatique de fbevents.js aux navigations internes : le module les envoie lui-même.
    const sansPushState = await page.evaluate(
      () => (window as unknown as { fbq: { disablePushState?: boolean } }).fbq.disablePushState,
    );
    expect(sansPushState).toBe(true);
    expect(a.google).toEqual([
      ["js", expect.anything()],
      ["config", ID.ga4, { send_page_view: false }],
      [
        "event",
        "page_view",
        { send_to: ID.ga4, page_title: expect.any(String), page_location: "http://localhost:3200/" },
      ],
      ["config", ID.ads, { send_page_view: false }],
    ]);
    expect(a.tiktokIds).toEqual([ID.tiktok]);
    expect(a.tiktok).toEqual([["page"]]);
    expect(JSON.stringify(a)).not.toContain("conversion");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cs-consent") ?? "{}"))).toMatchObject({
      version: 1,
      mesure: true,
      publicite: true,
      offre: { mesure: true, publicite: true },
    });
  });

  test("le bandeau revient si une catégorie proposée ne l'était pas au moment du choix", async ({ page }) => {
    const requetes = await preparer(page);
    // Choix fait quand seule la publicité était proposée ; Google Analytics est actif depuis.
    await page.addInitScript(() => {
      const choix = { version: 1, mesure: false, publicite: true, offre: { mesure: false, publicite: true } };
      localStorage.setItem("cs-consent", JSON.stringify({ ...choix, date: "2026-12-16T00:00:00.000Z" }));
    });
    await page.goto("/");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    // En attendant la réponse, l'accord déjà donné vaut : les balises publicitaires se chargent, pas GA4.
    await expect.poll(() => requetes.length).toBe(3);
    expect(requetes.some((u) => u.includes(`gtag/js?id=${ID.ads}`))).toBe(true);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await expect(page.getByRole("checkbox", { name: /^Publicité/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /^Mesure d’audience/ })).not.toBeChecked();
    await page.getByRole("checkbox", { name: /^Mesure d’audience/ }).check();
    await page.getByRole("button", { name: "Enregistrer mon choix" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cs-consent") ?? "{}"))).toMatchObject({
      mesure: true,
      publicite: true,
      offre: { mesure: true, publicite: true },
    });
    await expect.poll(async () => (await appels(page)).google?.some((x) => x[1] === ID.ga4)).toBe(true);
  });

  test("un choix enregistré sans les catégories proposées est redemandé", async ({ page }) => {
    await preparer(page);
    await page.addInitScript(() => {
      const choix = { version: 1, mesure: true, publicite: true, date: "2026-12-16T00:00:00.000Z" };
      localStorage.setItem("cs-consent", JSON.stringify(choix));
    });
    await page.goto("/");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
  });

  test("un événement émis avant le choix n'est pas rejoué à l'acceptation", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/solutions/restauration?utm_source=e2e");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    await page.getByRole("button", { name: "Tout accepter" }).click();
    await expect.poll(() => requetes.length).toBe(3);
    const a = await appels(page);
    // Seule la page vue de la page affichée part ; la solution consultée avant le choix est abandonnée.
    expect(a.meta).toEqual([
      ["init", ID.meta],
      ["track", "PageView"],
    ]);
    expect(a.tiktok).toEqual([["page"]]);
    expect(a.google?.filter((x) => x[0] === "event")).toEqual([
      [
        "event",
        "page_view",
        {
          send_to: ID.ga4,
          page_title: expect.any(String),
          page_location: "http://localhost:3200/solutions/restauration?utm_source=e2e",
        },
      ],
    ]);
  });

  test("Personnaliser : la mesure d'audience seule ne charge que Google Analytics", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("checkbox", { name: /^Mesure d’audience/ }).check();
    await page.getByRole("button", { name: "Enregistrer mon choix" }).click();
    await expect.poll(() => requetes.length).toBe(1);
    expect(requetes[0]).toContain(`gtag/js?id=${ID.ga4}`);
    await page.waitForTimeout(500);
    expect(requetes).toHaveLength(1);
    const a = await appels(page);
    expect(a.meta).toBeNull();
    expect(a.tiktok).toBeNull();
    // Google Ads est configuré mais relève de la publicité, non acceptée : seule la configuration GA4 est présente.
    expect(a.google?.map((x) => x.slice(0, 2))).toEqual([
      ["js", expect.anything()],
      ["config", ID.ga4],
      ["event", "page_view"],
    ]);
  });

  test("Personnaliser : la publicité seule charge Meta, Google Ads et TikTok", async ({ page }) => {
    const requetes = await preparer(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("checkbox", { name: /^Publicité/ }).check();
    await page.getByRole("button", { name: "Enregistrer mon choix" }).click();
    await expect.poll(() => requetes.length).toBe(3);
    // Le script gtag.js est alors chargé au nom de Google Ads.
    expect(requetes.some((u) => u.includes(`googletagmanager.com/gtag/js?id=${ID.ads}`))).toBe(true);
    const a = await appels(page);
    expect(a.meta).toEqual([
      ["init", ID.meta],
      ["track", "PageView"],
    ]);
    expect(a.google).toEqual([
      ["js", expect.anything()],
      ["config", ID.ads, { send_page_view: false }],
    ]);
    expect(a.tiktok).toEqual([["page"]]);
  });

  test("la solution consultée part vers Meta, Google et TikTok", async ({ page }) => {
    await preparer(page, { mesure: true, publicite: true });
    await page.goto("/solutions/restauration");
    await expect.poll(async () => (await appels(page)).meta?.length).toBe(3);
    const a = await appels(page);
    expect(a.meta).toContainEqual(["track", "ViewContent", { content_name: "restauration" }]);
    expect(a.google).toContainEqual([
      "event",
      "view_item",
      { send_to: ID.ga4, items: [{ item_id: "restauration", item_name: "restauration" }] },
    ]);
    expect(a.tiktok).toContainEqual(["track", "ViewContent", { content_name: "restauration" }]);
    expect(JSON.stringify(a.google)).not.toContain("conversion");
  });

  test("retirer son accord arrête les balises après rechargement", async ({ page }) => {
    const requetes = await preparer(page, { mesure: true, publicite: true });
    await page.goto("/");
    await expect.poll(() => requetes.length).toBe(3);
    await page.getByRole("button", { name: "Gérer mes cookies" }).click();
    await expect(page.getByRole("region", { name: BANDEAU })).toBeFocused();
    await page.getByRole("button", { name: "Tout refuser" }).click();
    // Balises chargées dont l'accord est retiré : la page se recharge pour retirer leurs scripts.
    await page.waitForLoadState("load");
    await expect.poll(async () => (await appels(page)).meta).toBeNull();
    expect(await appels(page)).toEqual(AUCUN_APPEL);
    requetes.length = 0;
    await page.reload();
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
  });

  test("la navigation interne vers une page publique envoie une page vue à chaque balise", async ({ page }) => {
    const requetes = await preparer(page, { mesure: true, publicite: true });
    await page.goto("/");
    await expect.poll(() => requetes.length).toBe(3);
    await expect.poll(async () => (await appels(page)).tiktok?.length).toBe(1);
    // Marqueur effacé par un rechargement complet : la suite doit rester une navigation interne.
    await page.evaluate(() => ((window as unknown as { marqueur: boolean }).marqueur = true));
    await page.locator('footer a[href="/solutions/restauration"]').click();
    await expect(page).toHaveURL(/\/solutions\/restauration$/);
    await expect.poll(async () => (await appels(page)).tiktok?.filter((x) => x[0] === "page").length).toBe(2);
    expect(await page.evaluate(() => (window as unknown as { marqueur?: boolean }).marqueur)).toBe(true);
    const a = await appels(page);
    expect(a.meta?.filter((x) => x[1] === "PageView")).toHaveLength(2);
    const pagesVues = a.google?.filter((x) => x[1] === "page_view") ?? [];
    expect(pagesVues).toHaveLength(2);
    expect(pagesVues[1]?.[2]).toMatchObject({ page_location: "http://localhost:3200/solutions/restauration" });
    // Google Ads ne reçoit pas de page vue ; aucun script n'est rechargé.
    expect(a.google?.filter((x) => x[0] === "event" && x[1] !== "page_view" && x[1] !== "view_item")).toEqual([]);
    expect(requetes).toHaveLength(3);
  });

  test("les pages privées n'envoient rien", async ({ page }) => {
    const requetes = await preparer(page, { mesure: true, publicite: true });
    await page.goto("/mon-espace");
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);
    // Lien d'un rendez-vous (jeton dans l'adresse), même avec l'accord : aucune balise.
    await page.goto("/rendez-vous/jeton-de-test");
    await page.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(page)).toEqual(AUCUN_APPEL);
  });

  test("le bandeau n'a pas de violation d'accessibilité, fermé ou ouvert", async ({ page }) => {
    await preparer(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("region", { name: BANDEAU })).toBeVisible();
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
    const zone = "section[aria-labelledby=cs-consent-titre]";
    expect((await new AxeBuilder({ page }).include(zone).withTags(tags).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await expect(page.getByRole("checkbox", { name: /^Mesure d’audience/ })).toBeVisible();
    expect((await new AxeBuilder({ page }).include(zone).withTags(tags).analyze()).violations).toEqual([]);
    // Page entière avec le bandeau ouvert.
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  });

  test("la réservation confirmée déclenche la conversion", async ({ page }, info) => {
    test.setTimeout(120_000);
    const requetes = await preparer(page, { mesure: true, publicite: true });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const email = `e2e-suivi-${Date.now()}@exemple.tg`;

    await page.goto("/reserver");
    await page.getByLabel("Votre adresse e-mail").fill(email);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    const { text } = await waitForMail(page, email, /code de connexion/);
    await page.getByLabel("Chiffre 1 sur 6").fill(text.match(/CyrSoftLab : (\d{6})/)?.[1] ?? "");

    await expect(page.getByRole("heading", { name: "Parlez-nous de votre projet" })).toBeVisible();
    // Début de réservation : déjà parti à la demande du code.
    const debut = await appels(page);
    expect(debut.meta).toContainEqual(["track", "InitiateCheckout"]);
    expect(debut.google).toContainEqual(["event", "begin_checkout", { send_to: ID.ga4 }]);
    expect(debut.tiktok).toContainEqual(["track", "InitiateCheckout"]);
    await page.getByLabel("Votre nom").fill("Visiteur [DÉMO]");
    await page.getByLabel("Votre projet en quelques mots").fill("[DÉMO] Test du suivi.");
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByRole("button", { name: /Visioconférence/ }).click();
    await page.getByRole("button", { name: "Choisir un créneau" }).click();

    // Jour et créneau choisis loin de ceux de reservation.spec.ts (premiers jours, premiers créneaux).
    const jours = page.getByRole("group", { name: "Jour" }).getByRole("button");
    await expect(jours.first()).toBeVisible();
    await jours.nth(Math.min(4 + info.parallelIndex, (await jours.count()) - 1)).click();
    await page.getByRole("group", { name: "Créneaux disponibles" }).getByRole("button").last().click();
    await page.getByRole("button", { name: "Confirmer la réservation" }).click();
    await expect(page.getByRole("heading", { name: "C’est réservé." })).toBeVisible();

    const a = await appels(page);
    expect(a.meta).toContainEqual(["track", "Schedule"]);
    expect(a.google).toContainEqual(["event", "generate_lead", { send_to: ID.ga4 }]);
    expect(a.google).toContainEqual(["event", "conversion", { send_to: `${ID.ads}/${ID.libelle}` }]);
    expect(a.tiktok).toContainEqual(["track", "SubmitForm"]);
    // La réservation n'est envoyée qu'une fois à chaque balise.
    expect(a.meta?.filter((x) => x[1] === "Schedule")).toHaveLength(1);
    expect(a.google?.filter((x) => x[1] === "conversion")).toHaveLength(1);
    expect(a.google?.filter((x) => x[1] === "generate_lead")).toHaveLength(1);
    expect(a.tiktok?.filter((x) => x[1] === "SubmitForm")).toHaveLength(1);

    // Lien « votre espace » de l'écran de confirmation : navigation interne vers une page muette, balises
    // chargées. La page se recharge en entier (le marqueur disparaît) et n'a plus aucune balise.
    await page.evaluate(() => ((window as unknown as { marqueur: boolean }).marqueur = true));
    await Promise.all([page.waitForEvent("load"), page.getByRole("link", { name: "votre espace" }).click()]);
    await expect(page).toHaveURL(/\/mon-espace$/);
    requetes.length = 0;
    await page.waitForTimeout(1_000);
    expect(await page.evaluate(() => (window as unknown as { marqueur?: boolean }).marqueur)).toBeUndefined();
    expect(await appels(page)).toEqual(AUCUN_APPEL);
    expect(requetes).toEqual([]);
  });

  test("une intégration désactivée cesse de se déclencher, les autres continuent", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    const requetes = await preparer(site, { mesure: true, publicite: true });
    await configurer(page, { ...TOUT_ACTIF, meta_actif: false });
    // Le bandeau reste affiché (d'autres intégrations sont actives) : on attend que Meta disparaisse du site.
    await expect(async () => {
      await site.goto("/solutions/restauration");
      await expect.poll(async () => (await appels(site)).tiktok?.length, { timeout: 3_000 }).toBeGreaterThan(0);
      expect((await appels(site)).meta).toBeNull();
    }).toPass({ timeout: 40_000 });

    requetes.length = 0;
    await site.goto("/solutions/restauration");
    await expect.poll(async () => (await appels(site)).tiktok?.length).toBe(2);
    const a = await appels(site);
    expect(a.meta).toBeNull();
    expect(a.google).toContainEqual(["config", ID.ga4, { send_page_view: false }]);
    expect(a.google).toContainEqual(["config", ID.ads, { send_page_view: false }]);
    expect(a.google).toContainEqual([
      "event",
      "view_item",
      { send_to: ID.ga4, items: [{ item_id: "restauration", item_name: "restauration" }] },
    ]);
    expect(a.tiktokIds).toEqual([ID.tiktok]);
    expect(a.tiktok).toContainEqual(["track", "ViewContent", { content_name: "restauration" }]);
    expect(requetes).toHaveLength(2);
    expect(requetes.some((u) => u.includes("connect.facebook.net"))).toBe(false);
  });

  test("tout désactiver supprime bandeau, bouton et balises", async ({ page, context }) => {
    test.setTimeout(90_000);
    const site = await context.newPage();
    await configurer(page, {});
    ficheVide = true;
    await attendreSite(site, false);
    // Aucun choix enregistré sur cette page : sans intégration, le bandeau ne vient pas après l'hydratation.
    await site.waitForTimeout(1_000);
    await expect(site.locator("section[aria-labelledby=cs-consent-titre]")).toHaveCount(0);
    const requetes = await preparer(site, { mesure: true, publicite: true });
    await site.goto("/");
    await site.waitForTimeout(1_000);
    expect(requetes).toEqual([]);
    expect(await appels(site)).toEqual(AUCUN_APPEL);
  });
});
