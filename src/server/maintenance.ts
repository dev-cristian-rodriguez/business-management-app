import "server-only";
import { prisma } from "@/lib/db";
import { deleteStoredFiles } from "./files";
import { log } from "./log";

const DAY = 86_400_000;

/** Days of activity log to keep (AUDIT_RETENTION_DAYS; 0 keeps everything). Default: 2 years. */
export function auditRetentionDays(env = process.env.AUDIT_RETENTION_DAYS): number {
  const n = Number(env ?? 730);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 730;
}

export type MaintenanceResult = { sessions: number; tokens: number; rateLimits: number; orphanFiles: number; auditLogs: number };

/**
 * Housekeeping for tables that only grow: expired sessions, used/expired sign-in tokens,
 * stale rate-limit buckets, photos never attached to a product, and audit entries older than
 * the retention window. Idempotent, so running it on several instances at once is harmless.
 */
export async function runMaintenance(now = new Date()): Promise<MaintenanceResult> {
  const [sessions, tokens, rateLimits] = await Promise.all([
    prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.authToken.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }] } }),
    prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }),
  ]);

  // Photos uploaded more than a day ago and never attached (form abandoned). Bounded per run.
  const orphans = await prisma.storedFile.findMany({
    where: { kind: "PRODUCT_IMAGE", product: null, createdAt: { lt: new Date(now.getTime() - DAY) } },
    select: { id: true, businessId: true },
    take: 1000,
  });
  const byBusiness = new Map<string, string[]>();
  for (const o of orphans) byBusiness.set(o.businessId, [...(byBusiness.get(o.businessId) ?? []), o.id]);
  for (const [businessId, ids] of byBusiness) await deleteStoredFiles(businessId, ids);

  const keepDays = auditRetentionDays();
  const auditLogs = keepDays > 0 ? await prisma.auditLog.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - keepDays * DAY) } } }) : { count: 0 };

  const result = { sessions: sessions.count, tokens: tokens.count, rateLimits: rateLimits.count, orphanFiles: orphans.length, auditLogs: auditLogs.count };
  log.info("maintenance.done", result);
  return result;
}

/**
 * Runs maintenance shortly after start-up and then every MAINTENANCE_INTERVAL_HOURS (default 24;
 * 0 disables it, e.g. when an external cron calls `npm run maintenance` instead).
 */
export function scheduleMaintenance() {
  const hours = Number(process.env.MAINTENANCE_INTERVAL_HOURS ?? 24);
  if (!Number.isFinite(hours) || hours <= 0) return;
  const run = () => void runMaintenance().catch((e) => log.error("maintenance.failed", { message: e instanceof Error ? e.message : String(e) }));
  setTimeout(run, 60_000).unref();
  setInterval(run, hours * 3_600_000).unref();
}
