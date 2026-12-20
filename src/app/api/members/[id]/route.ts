import { z } from "zod";
import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string, businessId: string) {
  const m = await prisma.membership.findFirst({ where: { id, businessId }, include: { user: { select: { name: true, email: true } } } });
  if (!m) throw new AppError("team.memberNotFound", 404);
  if (m.role === "OWNER") throw new AppError("team.cannotEditOwner", 403);
  return m;
}

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageTeam);
  const m = await load((await params).id, ctx.business.id);
  const { role } = z.object({ role: z.enum(["ADMIN", "EMPLOYEE"]) }).parse(await readJson(req));
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.membership.update({ where: { id: m.id }, data: { role } });
    if (m.role !== role) await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "member.role", m.id, { name: m.user.name, email: m.user.email, from: m.role, to: role });
    return u;
  });
  return ok(updated);
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageTeam);
  const m = await load((await params).id, ctx.business.id);
  await prisma.$transaction(async (tx) => {
    await tx.membership.delete({ where: { id: m.id } });
    // Don't leave the removed member pointing at a business they can no longer open.
    await tx.user.updateMany({ where: { id: m.userId, activeBusinessId: ctx.business.id }, data: { activeBusinessId: null } });
    await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "member.remove", m.id, { name: m.user.name, email: m.user.email, role: m.role, since: m.createdAt.toISOString() });
  });
  return new Response(null, { status: 204 });
});
