import "server-only";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/http";
import { getStorage } from "./storage";
import { appUrl, getMailer } from "./mail";
import { passwordChangedEmail, passwordResetEmail, verifyEmailEmail } from "./mail/templates";
import { hashPassword, verifyPassword } from "./password";
import { consumeToken, issueToken } from "./tokens";

/**
 * Account lifecycle that doesn't depend on the request (cookies/headers), so route handlers and
 * tests share it: password reset, email verification, password-changed notices and deletion.
 */

type MailUser = { id: string; name: string; email: string; locale: string };

/** Emails a reset link when the account exists. Silent otherwise (the caller always answers 200). */
export async function requestPasswordReset(email: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, locale: true } });
  if (!user) return false;
  const token = await issueToken(user.id, "PASSWORD_RESET");
  const url = appUrl(`/reset-password?token=${token}`);
  await getMailer().send({ to: user.email, ...passwordResetEmail(user, url) });
  return true;
}

/**
 * Sets a new password from a reset link. Proving inbox access also verifies the email, and a
 * forced change (mustChangePassword) is no longer needed. Returns the userId; the caller revokes
 * sessions and signs the user in.
 */
export async function resetPasswordWithToken(token: string, password: string): Promise<string> {
  const userId = await consumeToken(token, "PASSWORD_RESET");
  if (!userId) throw new AppError("account.invalidResetLink", 400, "INVALID_TOKEN");
  const passwordHash = await hashPassword(password);
  const user = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, mustChangePassword: false, emailVerifiedAt: new Date() },
    select: { id: true, name: true, email: true, locale: true, emailVerifiedAt: true },
  });
  await sendPasswordChangedNotice(user);
  return userId;
}

export async function sendVerificationEmail(user: MailUser) {
  const token = await issueToken(user.id, "EMAIL_VERIFY");
  await getMailer().send({ to: user.email, ...verifyEmailEmail(user, appUrl(`/verify-email?token=${token}`)) });
}

/** Marks the email verified. Returns false for unknown, expired or already used links. */
export async function verifyEmailToken(token: string): Promise<boolean> {
  const userId = await consumeToken(token, "EMAIL_VERIFY");
  if (!userId) return false;
  await prisma.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
  return true;
}

/** "Your password was changed" notice, with a link to reset it if it wasn't them. Best-effort. */
export async function sendPasswordChangedNotice(user: MailUser) {
  try {
    await getMailer().send({ to: user.email, ...passwordChangedEmail(user, appUrl("/forgot-password")) });
  } catch (e) {
    console.error("[mail] password-changed notice failed", e);
  }
}

/**
 * Deletes the account after checking the password.
 *  - Refused while the user owns a business that still has other members (they must remove
 *    them first, so nobody loses a business they work in).
 *  - Businesses where the user is the only member are deleted with all their data.
 *  - Memberships in other people's businesses disappear; records they created there are kept
 *    (author set to null by the schema).
 * Sessions and tokens cascade with the user. Stored objects are removed best-effort.
 */
export async function deleteAccount(userId: string, password: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(password, user.passwordHash))) throw new AppError("auth.wrongCurrentPassword", 400);

  const memberships = await prisma.membership.findMany({
    where: { userId },
    include: { business: { select: { id: true, name: true, _count: { select: { members: true } } } } },
  });
  const shared = memberships.find((m) => m.role === "OWNER" && m.business._count.members > 1);
  if (shared) throw new AppError("account.ownerWithMembers", 409, "OWNS_SHARED_BUSINESS", { business: shared.business.name });

  const soloIds = memberships.filter((m) => m.business._count.members === 1).map((m) => m.businessId);
  const keys = (await prisma.storedFile.findMany({ where: { businessId: { in: soloIds } }, select: { key: true } })).map((f) => f.key);

  await prisma.$transaction(async (tx) => {
    // RecurringExpense → ExpenseCategory is ON DELETE RESTRICT, so remove templates before the cascade.
    await tx.recurringExpense.deleteMany({ where: { businessId: { in: soloIds } } });
    await tx.business.deleteMany({ where: { id: { in: soloIds } } });
    await tx.user.delete({ where: { id: userId } });
  });
  await Promise.all(keys.map((k) => getStorage().delete(k).catch(() => {})));
  return { deletedBusinesses: soloIds.length };
}
