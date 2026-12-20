import { z } from "zod";
import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { requireApi } from "@/server/auth";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string, businessId: string) {
  const m = await prisma.membership.findFirst({ where: { id, businessId } });
  if (!m) throw new AppError("Miembro no encontrado", 404);
  if (m.role === "OWNER") throw new AppError("No puedes modificar al propietario", 403);
  return m;
}

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageTeam);
  const m = await load((await params).id, ctx.business.id);
  const { role } = z.object({ role: z.enum(["ADMIN", "EMPLOYEE"]) }).parse(await readJson(req));
  return ok(await prisma.membership.update({ where: { id: m.id }, data: { role } }));
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageTeam);
  const m = await load((await params).id, ctx.business.id);
  await prisma.$transaction([
    prisma.membership.delete({ where: { id: m.id } }),
    // Don't leave the removed member pointing at a business they can no longer open.
    prisma.user.updateMany({ where: { id: m.userId, activeBusinessId: ctx.business.id }, data: { activeBusinessId: null } }),
  ]);
  return new Response(null, { status: 204 });
});
