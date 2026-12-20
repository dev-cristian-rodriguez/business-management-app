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

const getSessionUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { id: sha256(token) },
    include: { user: { select: { id: true, name: true, email: true, activeBusinessId: true } } },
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
  if (ctx === "no-business") redirect("/crear-negocio");
  return ctx;
}

/** For route handlers: throws 401/403 AppErrors. */
export async function requireApi(check?: (role: Role) => boolean): Promise<AppContext> {
  const ctx = await getContext();
  if (ctx === null) throw new AppError("Inicia sesión para continuar", 401);
  if (ctx === "no-business") throw new AppError("Crea o únete a un negocio primero", 403);
  if (check && !check(ctx.role)) throw new AppError("Tu rol no tiene permiso para esta acción", 403);
  return ctx;
}

// ── Naive in-memory rate limit for auth endpoints ─────
const attempts = new Map<string, { count: number; reset: number }>();
export async function rateLimit(key: string, max = 10, windowMs = 15 * 60_000) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const k = `${ip}:${key}`;
  const now = Date.now();
  const entry = attempts.get(k);
  if (!entry || entry.reset < now) {
    attempts.set(k, { count: 1, reset: now + windowMs });
    return;
  }
  entry.count++;
  if (entry.count > max) throw new AppError("Demasiados intentos. Espera unos minutos e intenta de nuevo.", 429);
}
