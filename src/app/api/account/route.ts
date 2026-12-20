import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { accountSchema } from "@/lib/validators";
import { getUserOnly, hashPassword, rateLimit, revokeSessions, verifyPassword } from "@/server/auth";

export const PATCH = route(async (req) => {
  const me = await getUserOnly();
  if (!me) throw new AppError("Inicia sesión para continuar", 401);
  const input = accountSchema.parse(await readJson(req));
  const data: { name?: string; passwordHash?: string; mustChangePassword?: boolean } = {};
  if (input.name) data.name = input.name;
  if (input.newPassword) {
    await rateLimit("password", { account: me.id, max: 10 });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await verifyPassword(input.currentPassword ?? "", user.passwordHash))) throw new AppError("La contraseña actual no es correcta", 400);
    if (input.newPassword === input.currentPassword) throw new AppError("La nueva contraseña debe ser distinta a la actual");
    data.passwordHash = await hashPassword(input.newPassword);
    data.mustChangePassword = false;
  }
  await prisma.user.update({ where: { id: me.id }, data });
  // A password change signs out every other device.
  const signedOut = data.passwordHash ? await revokeSessions(me.id) : 0;
  return ok({ ok: true, signedOut });
});
