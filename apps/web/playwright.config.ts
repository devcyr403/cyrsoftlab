import { defineConfig, devices } from "@playwright/test";

const NAVIGATEURS = [
  { name: "ordinateur", device: "Desktop Chrome" },
  { name: "mobile", device: "Pixel 7" },
  { name: "firefox", device: "Desktop Firefox" },
  { name: "safari", device: "Desktop Safari" },
  { name: "iphone", device: "iPhone 15" },
  { name: "tablette", device: "iPad (gen 11)" },
];

/** Tests de bout en bout du site, sur le build de production (`pnpm build` avant). */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3200", trace: "retain-on-failure" },
  // Chrome, Firefox et Safari (WebKit) sur ordinateur ; Android, iPhone et iPad.
  // suivi.spec.ts modifie la fiche unique « Suivi marketing » de l'admin, lue par toutes les pages : il tourne
  // seul, dans le projet « suivi », après tous les autres (dependencies). Pour le lancer sans eux :
  // `playwright test --project=suivi --no-deps`.
  projects: [
    ...NAVIGATEURS.map(({ name, device }) => ({ name, use: { ...devices[device] }, testIgnore: /suivi\.spec/ })),
    {
      name: "suivi",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /suivi\.spec\.ts/,
      dependencies: NAVIGATEURS.map((n) => n.name),
    },
  ],
  webServer: {
    command: "pnpm exec next start --port 3200",
    url: "http://localhost:3200",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
