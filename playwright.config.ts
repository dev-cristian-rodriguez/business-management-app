import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (e2e/*.spec.ts) against a running app with the seeded demo data.
 *
 *   E2E_BASE_URL      where the app is (default http://localhost:3100)
 *   E2E_START_SERVER  "1" → start `npm run start -- -p 3100` from an existing `next build`
 *
 * Tests run one at a time: several of them sign in as the same demo user and the language
 * test changes that user's saved locale, so parallel workers would see each other's state.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "test-results/artifacts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "test-results/report", open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    locale: "en-US",
    timezoneId: "America/Bogota",
  },
  projects: [
    // API-only specs don't depend on the viewport: run them once, on desktop.
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /api-permissions\.spec\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
  ],
  webServer:
    process.env.E2E_START_SERVER === "1"
      ? {
          command: "npm run start -- -p 3100",
          url: `${baseURL}/api/health`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          stdout: "pipe",
          stderr: "pipe",
        }
      : undefined,
});
