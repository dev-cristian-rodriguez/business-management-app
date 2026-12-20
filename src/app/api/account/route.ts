import { cookies } from "next/headers";
import { after } from "next/server";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { accountSchema, deleteAccountSchema } from "@/lib/validators";
import { deleteAccount, sendPasswordChangedNotice } from "@/server/account";
import { getUserOnly, hashPassword, rateLimit, revokeSessions, SESSION_COOKIE, verifyPassword } from "@/server/auth";

export const PATCH = route(async (req) => {
  const me = await getUserOnly();
  if (!me) throw new AppError("auth.signInRequired", 401);
  const input = accountSchema.parse(await readJson(req));
  const data: { name?: string; passwordHash?: string; mustChangePassword?: boolean } = {};
  if (input.name) data.name = input.name;
  if (input.newPassword) {
    await rateLimit("password", { account: me.id, max: 10 });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await verifyPassword(input.currentPassword ?? "", user.passwordHash))) throw new AppError("auth.wrongCurrentPassword", 400);
    if (input.newPassword === input.currentPassword) throw new AppError("auth.samePassword");
    data.passwordHash = await hashPassword(input.newPassword);
    data.mustChangePassword = false;
  }
  const updated = await prisma.user.update({ where: { id: me.id }, data, select: { id: true, name: true, email: true, locale: true } });
  // A password change signs out every other device and notifies the account's inbox.
  const signedOut = data.passwordHash ? await revokeSessions(me.id) : 0;
  if (data.passwordHash) after(() => sendPasswordChangedNotice(updated));
  return ok({ ok: true, signedOut });
});

/** Deletes the signed-in account (password required). See deleteAccount for the rules. */
export const DELETE = route(async (req) => {
  const me = await getUserOnly();
  if (!me) throw new AppError("auth.signInRequired", 401);
  const { password } = deleteAccountSchema.parse(await readJson(req));
  await rateLimit("delete-account", { account: me.id, max: 5, accountMax: 5 });
  await deleteAccount(me.id, password);
  (await cookies()).delete(SESSION_COOKIE); // the session rows went with the user
  return ok({ ok: true });
});
