import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/http";

export { DUMMY_HASH, hashPassword, verifyPassword } from "./password";

export const SESSION_COOKIE = "bm_session";
const SESSION_DAYS = 30;

// ── Sessions ───────────────────────────────────────────
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  // Housekeeping: drop this user's expired sessions whenever a new one is issued.
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  await prisma.session.create({ data: { id: sha256(token), userId, expiresAt, userAgent: ua } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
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
    include: { user: { select: { id: true, name: true, email: true, activeBusinessId: true, mustChangePassword: true, locale: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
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
  if ((await getSessionUser())?.mustChangePassword) redirect("/cambiar-contrasena");
  if (ctx === "no-business") redirect("/crear-negocio");
  return ctx;
}

/** For route handlers: throws 401/403 AppErrors. */
export async function requireApi(check?: (role: Role) => boolean): Promise<AppContext> {
  const ctx = await getContext();
  if (ctx === null) throw new AppError("Inicia sesión para continuar", 401);
  if ((await getSessionUser())?.mustChangePassword) throw new AppError("Debes cambiar tu contraseña antes de continuar", 403, "PASSWORD_CHANGE_REQUIRED");
  if (ctx === "no-business") throw new AppError("Crea o únete a un negocio primero", 403);
  if (check && !check(ctx.role)) throw new AppError("Tu rol no tiene permiso para esta acción", 403);
  return ctx;
}

// ── In-memory rate limiting for auth endpoints ─────────
// Per-client and per-account buckets: rotating IPs doesn't help guess one account's password,
// and one IP can't hammer many accounts. X-Forwarded-For is trusted only when TRUST_PROXY=1
// (behind a reverse proxy you control); otherwise any client could spoof it.
// Single-process only: use Redis or similar if you run several instances.
type Bucket = { count: number; reset: number };
const buckets = new Map<string, Bucket>();
let lastSweep = 0;

async function clientIp() {
  const h = await headers();
  if (process.env.TRUST_PROXY === "1") {
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
    if (ip) return ip;
  }
  return "direct";
}

function hit(key: string, max: number, windowMs: number, now: number) {
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= max;
}

/**
 * Throws 429 when either the client or (if given) the account exceeded its budget.
 * `account` buckets are shared across all IPs.
 */
export async function rateLimit(scope: string, opts: { account?: string; max?: number; accountMax?: number; windowMs?: number } = {}) {
  const { account, max = 10, accountMax = 20, windowMs = 15 * 60_000 } = opts;
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  }
  const ip = await clientIp();
  const okIp = hit(`${scope}:ip:${ip}:${account ?? ""}`, max, windowMs, now);
  const okAccount = account ? hit(`${scope}:acct:${account}`, accountMax, windowMs, now) : true;
  if (!okIp || !okAccount) throw new AppError("Demasiados intentos. Espera unos minutos e intenta de nuevo.", 429);
}

/** Clears an account's failed-attempt budget after a successful login. */
export function resetRateLimit(scope: string, account: string) {
  for (const k of buckets.keys()) if (k.startsWith(`${scope}:`) && k.endsWith(`:${account}`)) buckets.delete(k);
  buckets.delete(`${scope}:acct:${account}`);
}
