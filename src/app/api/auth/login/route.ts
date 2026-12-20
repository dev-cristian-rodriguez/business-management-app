import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { loginSchema } from "@/lib/validators";
import { createSession, DUMMY_HASH, purgeExpiredSessions, rateLimit, resetRateLimit, verifyPassword } from "@/server/auth";

export const POST = route(async (req) => {
  const input = loginSchema.parse(await readJson(req));
  await rateLimit("login", { account: input.email });
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw new AppError("Correo o contraseña incorrectos", 401);
  resetRateLimit("login", input.email);
  await createSession(user.id);
  if (Math.random() < 0.05) await purgeExpiredSessions();
  return ok({ ok: true });
});
