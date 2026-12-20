import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (e2e/*.spec.ts) against a running app with the seeded demo data.
 *
 *   E2E_BASE_URL      where the app is (default http://localhost:3100)
 *   E2E_START_SERVER  "1" → migrate + seed the e2e database, then start `npm run start -- -p 3100`
 *                     from an existing `next build`, pointed at that database
 *   E2E_DATABASE_URL  database for that server (default: DATABASE_URL with the name + "_e2e"),
 *                     so test records never land in your development data
 *
 * Tests run one at a time: several of them sign in as the same demo user and the language
 * test changes that user's saved locale, so parallel workers would see each other's state.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");
function e2eDatabaseUrl() {
  if (process.env.E2E_DATABASE_URL) return process.env.E2E_DATABASE_URL;
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL (or E2E_DATABASE_URL) to start the e2e server");
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `${url.pathname.replace(/\/$/, "")}_e2e`;
  return url.toString();
}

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
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /apiPermissions\.spec\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
  ],
  webServer:
    process.env.E2E_START_SERVER === "1"
      ? {
          // Migrations create the database if needed; the seed is idempotent.
          command: "npx prisma migrate deploy && npm run db:seed && npm run start -- -p 3100",
          env: { DATABASE_URL: e2eDatabaseUrl(), MAINTENANCE_INTERVAL_HOURS: "0" },
          url: `${baseURL}/api/health`,
          reuseExistingServer: false,
          timeout: 120_000,
          stdout: "pipe",
          stderr: "pipe",
        }
      : undefined,
});
