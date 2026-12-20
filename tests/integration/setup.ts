import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "../../vitest.config";

/** Creates (if needed) and syncs the test database schema. Additive only — never resets data. */
export default function setup() {
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: ["ignore", "ignore", "inherit"],
  });
}
