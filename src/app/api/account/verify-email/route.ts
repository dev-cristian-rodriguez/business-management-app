import { prisma } from "@/lib/db";
import { AppError, ok, route } from "@/lib/http";
import { sendVerificationEmail } from "@/server/account";
import { getUserOnly, rateLimit } from "@/server/auth";

/** Re-sends the verification email to the signed-in user (a few times per hour at most). */
export const POST = route(async () => {
  const me = await getUserOnly();
  if (!me) throw new AppError("auth.signInRequired", 401);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { id: true, name: true, email: true, locale: true, emailVerifiedAt: true } });
  if (user.emailVerifiedAt) return ok({ ok: true, alreadyVerified: true });
  await rateLimit("verify-email", { account: user.id, max: 5, accountMax: 3, windowMs: 60 * 60_000 });
  await sendVerificationEmail(user);
  return ok({ ok: true });
});
