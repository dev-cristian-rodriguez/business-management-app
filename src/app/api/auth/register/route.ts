import { after } from "next/server";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { registerSchema } from "@/lib/validators";
import { sendVerificationEmail } from "@/server/account";
import { createSession, hashPassword, rateLimit } from "@/server/auth";
import { createBusiness } from "@/server/ledger";
import { getUiLocale } from "@/i18n/server";

export const POST = route(async (req) => {
  await rateLimit("register", { max: 20 });
  const input = registerSchema.parse(await readJson(req));
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw new AppError("auth.emailTaken", 409);
  const passwordHash = await hashPassword(input.password);
  const locale = await getUiLocale(); // language chosen on the sign-up page
  const user = await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { name: input.name, email: input.email, passwordHash, locale, termsAcceptedAt: new Date() } });
    await createBusiness(u.id, { name: input.businessName, category: input.businessCategory }, tx, locale);
    return u;
  });
  await createSession(user.id);
  // Usage isn't blocked while unverified; the app shows a banner until the link is opened.
  after(() => sendVerificationEmail(user).catch((e) => console.error("[register] verification email failed", e)));
  return ok({ ok: true }, 201);
});
