import path from "node:path";
import { defineConfig } from "vitest/config";

/** Integration tests use their own database so they never touch your dev data. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://business:business_dev@localhost:5432/business_management_test?schema=public";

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
