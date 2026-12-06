import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright tests for the interactive prototype (src/app/prototype).
 * Run:  npm run test:prototype   (starts `next dev` on :3000 if it isn't running)
 * Uses no Supabase and no secrets.
 */
const PORT = Number(process.env.NF_PROTOTYPE_PORT ?? 3000);

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results/prototype",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }], ["json", { outputFile: "test-results/prototype-results.json" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run dev -- -p ${PORT}`,
    url: `http://localhost:${PORT}/prototype`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: "mobile-390", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, testMatch: /mobile\.spec/ },
  ],
});
