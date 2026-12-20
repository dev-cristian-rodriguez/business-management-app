import { z } from "zod";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { getUserOnly } from "@/server/auth";

export const POST = route(async (req) => {
  const me = await getUserOnly();
  if (!me) throw new AppError("Inicia sesión para continuar", 401);
  const { businessId } = z.object({ businessId: z.string().min(1) }).parse(await readJson(req));
  const m = await prisma.membership.findUnique({ where: { userId_businessId: { userId: me.id, businessId } } });
  if (!m) throw new AppError("No perteneces a ese negocio", 403);
  await prisma.user.update({ where: { id: me.id }, data: { activeBusinessId: businessId } });
  return ok({ ok: true });
});
