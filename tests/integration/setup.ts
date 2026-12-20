import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "../../vitest.config";

/** Creates (if needed) the test database and applies pending migrations. Never resets data. */
export default function setup() {
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: ["ignore", "ignore", "inherit"],
  });
}
