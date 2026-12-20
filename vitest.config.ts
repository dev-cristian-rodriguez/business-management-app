import path from "node:path";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Integration tests use their own database so they never touch your dev data:
 * TEST_DATABASE_URL, or the DATABASE_URL server with the database name + "_test".
 * Both are read from the environment or from .env (no credentials in source).
 */
const env = { ...loadEnv("test", process.cwd(), ""), ...process.env };
function testDatabaseUrl() {
  if (env.TEST_DATABASE_URL) return env.TEST_DATABASE_URL;
  if (!env.DATABASE_URL) throw new Error("Set DATABASE_URL (or TEST_DATABASE_URL) in .env to run the integration tests");
  const url = new URL(env.DATABASE_URL);
  url.pathname = `${url.pathname.replace(/\/$/, "")}_test`;
  return url.toString();
}
export const TEST_DATABASE_URL = testDatabaseUrl();

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // `server-only` throws outside a React Server Components bundle; tests run in plain Node.
      "server-only": path.resolve(import.meta.dirname, "tests/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    env: { DATABASE_URL: TEST_DATABASE_URL },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // `npm run test:coverage`. No thresholds yet: the numbers are reported, not enforced.
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "html", "json-summary"],
      reportsDirectory: "coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.d.ts"],
    },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { extends: true, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: ["tests/integration/setup.ts"] } },
    ],
  },
});
