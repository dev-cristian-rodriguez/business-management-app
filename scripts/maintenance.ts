/**
 * One-off housekeeping run (the server also runs it daily; see src/server/maintenance.ts).
 * Usage: npm run maintenance
 */
import { prisma } from "@/lib/db";
import { runMaintenance } from "@/server/maintenance";

runMaintenance()
  .then((r) => console.log(JSON.stringify(r)))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
