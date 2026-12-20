import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/http";
import { SESSION_COOKIE, SESSION_MS, sessionCookieOptions } from "@/lib/session";

export { DUMMY_HASH, hashPassword, verifyPassword } from "./password";

export { SESSION_COOKIE } from "@/lib/session";
/** Extend a session at most once a day (one UPDATE per session per day, not per request). */
const RENEW_AFTER_MS = 86_400_000;

// ── Sessions ───────────────────────────────────────────
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  // Housekeeping: drop this user's expired sessions whenever a new one is issued.
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  await prisma.session.create({ data: { id: sha256(token), userId, expiresAt, userAgent: ua } });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Hash of the current request's session token (the stored Session.id), if any. */
export async function currentSessionId() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sha256(token) : null;
}

/** Signs the user out everywhere except (optionally) the current session — e.g. after a password change. */
export async function revokeSessions(userId: string, keepCurrent = true) {
  const keep = keepCurrent ? await currentSessionId() : null;
  const r = await prisma.session.deleteMany({ where: { userId, ...(keep ? { id: { not: keep } } : {}) } });
  return r.count;
}

/** Deletes every expired session (all users). Cheap; called opportunistically on login. */
export async function purgeExpiredSessions() {
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}

const getSessionUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { id: sha256(token) },
    include: { user: { select: { id: true, name: true, email: true, activeBusinessId: true, mustChangePassword: true, locale: true, emailVerifiedAt: true } } },
  });
  const now = Date.now();
  if (!session || session.expiresAt.getTime() < now) return null;
  // Sliding expiry: active users stay signed in. The proxy refreshes the cookie to match.
  if (session.expiresAt.getTime() - now < SESSION_MS - RENEW_AFTER_MS) {
    await prisma.session.updateMany({ where: { id: session.id }, data: { expiresAt: new Date(now + SESSION_MS) } }).catch(() => {});
  }
  return session.user;
});

export type AppContext = {
  user: { id: string; name: string; email: string };
  business: { id: string; name: string; category: string; phone: string | null; address: string | null; taxId: string | null };
  role: Role;
  businesses: { id: string; name: string; category: string; role: Role }[];
};

/** Current user + active business (falls back to the first membership). */
export const getContext = cache(async (): Promise<AppContext | null | "no-business"> => {
  const user = await getSessionUser();
  if (!user) return null;
  const memberships = await prisma.membership.findMany({
    where: { userId: user.id },
    include: { business: { select: { id: true, name: true, category: true, phone: true, address: true, taxId: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return "no-business";
  const active = memberships.find((m) => m.businessId === user.activeBusinessId) ?? memberships[0];
  return {
    user: { id: user.id, name: user.name, email: user.email },
    business: active.business,
    role: active.role,
    businesses: memberships.map((m) => ({ id: m.business.id, name: m.business.name, category: m.business.category, role: m.role })),
  };
});

export async function getUserOnly() {
  return getSessionUser();
}

/** For pages: redirect to login (or business onboarding) when needed. */
export async function requirePage(): Promise<AppContext> {
  const ctx = await getContext();
  if (ctx === null) redirect("/login");
  if ((await getSessionUser())?.mustChangePassword) redirect("/change-password");
  if (ctx === "no-business") redirect("/create-business");
  return ctx;
}

/** For route handlers: throws 401/403 AppErrors. */
export async function requireApi(check?: (role: Role) => boolean): Promise<AppContext> {
  const ctx = await getContext();
  if (ctx === null) throw new AppError("auth.signInRequired", 401);
  if ((await getSessionUser())?.mustChangePassword) throw new AppError("auth.passwordChangeRequired", 403, "PASSWORD_CHANGE_REQUIRED");
  if (ctx === "no-business") throw new AppError("auth.businessRequired", 403);
  if (check && !check(ctx.role)) throw new AppError("auth.forbidden", 403);
  return ctx;
}

// ── Rate limiting for auth endpoints (shared, in Postgres) ─────────
// Per-client and per-account buckets: rotating IPs doesn't help guess one account's password,
// and one IP can't hammer many accounts. X-Forwarded-For is trusted only when TRUST_PROXY=1
// (behind a reverse proxy you control); otherwise any client could spoof it.
// Counters live in the RateLimit table, so they survive restarts and are shared by every
// instance. Each hit is one atomic upsert (fixed window).

export async function clientIp() {
  const h = await headers();
  if (process.env.TRUST_PROXY === "1") {
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
    if (ip) return ip;
  }
  return "direct";
}

/** Atomically counts one hit in `key`'s window; returns the count so far in this window. */
async function hit(key: string, windowMs: number): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + ${windowMs} * interval '1 millisecond')
    ON CONFLICT ("key") DO UPDATE SET
      "count"   = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return Number(rows[0]?.count ?? 1);
}

let lastSweep = 0;
/**
 * Throws 429 when either the client or (if given) the account exceeded its budget.
 * `account` buckets are shared across all IPs.
 */
export async function rateLimit(scope: string, opts: { account?: string; max?: number; accountMax?: number; windowMs?: number } = {}) {
  const { account, max = 10, accountMax = 20, windowMs = 15 * 60_000 } = opts;
  if (Date.now() - lastSweep > 10 * 60_000) {
    lastSweep = Date.now();
    void prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
  }
  const ip = await clientIp();
  const [byIp, byAccount] = await Promise.all([hit(`${scope}:ip:${ip}:${account ?? ""}`, windowMs), account ? hit(`${scope}:acct:${account}`, windowMs) : 0]);
  if (byIp > max || byAccount > accountMax) throw new AppError("auth.tooManyAttempts", 429);
}

/** Clears an account's failed-attempt budget after a successful login. */
export async function resetRateLimit(scope: string, account: string) {
  await prisma.rateLimit.deleteMany({ where: { OR: [{ key: `${scope}:acct:${account}` }, { key: { startsWith: `${scope}:ip:`, endsWith: `:${account}` } }] } });
}
