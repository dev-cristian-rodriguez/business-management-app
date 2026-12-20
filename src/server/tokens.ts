import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { AuthTokenKind } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * One-time email links (password reset, email verification).
 *
 * The raw token (32 random bytes, base64url) only travels in the email; the database keeps its
 * SHA-256, so a leaked table can't be turned into working links. Issuing a token deletes the
 * user's older unused tokens of the same kind, so only the latest email works.
 */
export const TOKEN_TTL_MS: Record<AuthTokenKind, number> = {
  PASSWORD_RESET: 60 * 60_000,
  EMAIL_VERIFY: 7 * 86_400_000,
};

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 bytes in base64url, unpadded
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function issueToken(userId: string, kind: AuthTokenKind, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    // Older unused links stop working; expired/used rows of this kind are cleaned up too.
    prisma.authToken.deleteMany({ where: { userId, kind, OR: [{ usedAt: null }, { expiresAt: { lt: now } }] } }),
    prisma.authToken.create({ data: { userId, kind, tokenHash: sha256(token), expiresAt: new Date(now.getTime() + TOKEN_TTL_MS[kind]) } }),
  ]);
  return token;
}

/** Finds the live (unused, unexpired) token row without consuming it. */
async function findLive(token: string, kind: AuthTokenKind, now: Date) {
  if (!TOKEN_RE.test(token)) return null;
  const hash = sha256(token);
  const row = await prisma.authToken.findUnique({ where: { tokenHash: hash } });
  // Constant-time comparison of the stored hash (defense in depth on top of the indexed lookup).
  if (!row || !timingSafeEqual(Buffer.from(row.tokenHash), Buffer.from(hash))) return null;
  if (row.kind !== kind || row.usedAt || row.expiresAt <= now) return null;
  return row;
}

/** True when the link would still work (used to show "link expired" before the form). */
export async function isTokenValid(token: string, kind: AuthTokenKind, now = new Date()) {
  return !!(await findLive(token, kind, now));
}

/**
 * Consumes a token: returns its userId, or null when it is unknown, of another kind, expired or
 * already used. Marking it used is a conditional update, so two concurrent clicks can't both win.
 */
export async function consumeToken(token: string, kind: AuthTokenKind, now = new Date()): Promise<string | null> {
  const row = await findLive(token, kind, now);
  if (!row) return null;
  const r = await prisma.authToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
  return r.count === 1 ? row.userId : null;
}
