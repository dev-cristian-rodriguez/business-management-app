import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route, sentOnly } from "@/lib/http";
import { clientSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi();
  const { id } = await params;
  const raw = await readJson(req);
  const data = sentOnly(clientSchema.partial().parse(raw), raw);
  // Only owners/admins decide how much credit a client gets.
  if (data.creditLimit !== undefined && !can.manageCatalog(ctx.role)) throw new AppError("auth.forbidden", 403);
  const r = await prisma.client.updateMany({ where: { id, businessId: ctx.business.id }, data });
  if (!r.count) throw new AppError("notFound.contact", 404);
  return ok({ ok: true });
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const open = await prisma.debt.count({ where: { businessId: ctx.business.id, clientId: id, status: "OPEN" } });
  if (open) throw new AppError("debt.contactHasOpenDebts", 409);
  const actor = { businessId: ctx.business.id, userId: ctx.user.id };
  // Delete + audit entry atomically; the entry keeps the whole record.
  await prisma.$transaction(async (tx) => {
    const row = await tx.client.findFirst({ where: { id, businessId: ctx.business.id } });
    if (!row) throw new AppError("notFound.contact", 404);
    await tx.client.delete({ where: { id: row.id } });
    await audit(tx, actor, "client.delete", row.id, { name: row.name, phone: row.phone, email: row.email, document: row.document, note: row.note });
  });
  return new Response(null, { status: 204 });
});
