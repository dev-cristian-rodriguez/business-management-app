import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 2_000;
const VERSION = process.env.APP_VERSION ?? process.env.npm_package_version ?? "dev";

/** Resolves true when `SELECT 1` answers within the timeout. */
async function pingDb(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), DB_TIMEOUT_MS);
  });
  try {
    return await Promise.race([prisma.$queryRaw`SELECT 1`.then(() => true), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Public liveness/readiness probe for load balancers and uptime monitors.
 * 200 `{status:"ok"}` when the database answers, 503 otherwise. Reveals nothing sensitive.
 */
export async function GET() {
  const dbOk = await pingDb();
  const body = { status: dbOk ? "ok" : "error", db: dbOk ? "ok" : "down", version: VERSION, uptime: Math.round(process.uptime()) };
  return Response.json(body, { status: dbOk ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
