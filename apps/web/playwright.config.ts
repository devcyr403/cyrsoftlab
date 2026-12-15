import { defineConfig, devices } from "@playwright/test";

/** Tests de bout en bout du site, sur le build de production (`pnpm build` avant). */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3200", trace: "retain-on-failure" },
  // Chrome, Firefox et Safari (WebKit) sur ordinateur ; Android, iPhone et iPad.
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "safari", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "tablette", use: { ...devices["iPad (gen 11)"] } },
  ],
  webServer: {
    command: "pnpm exec next start --port 3200",
    url: "http://localhost:3200",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
