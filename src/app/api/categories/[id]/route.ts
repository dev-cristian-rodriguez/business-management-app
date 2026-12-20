import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route, sentOnly } from "@/lib/http";
import { categorySchema } from "@/lib/validators";
import { diffFields } from "@/server/audit-diff";
import { requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

export const PATCH = route(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const raw = await readJson(req);
  const data = sentOnly(categorySchema.partial().parse(raw), raw);
  const current = await prisma.expenseCategory.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!current) throw new AppError("notFound.categoryNotFound", 404);
  const changes = diffFields(current, data);
  await prisma.$transaction(async (tx) => {
    const r = await tx.expenseCategory.updateMany({ where: { id, businessId: ctx.business.id }, data });
    if (!r.count) throw new AppError("notFound.categoryNotFound", 404);
    if (Object.keys(changes).length) await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "category.change", id, { name: current.name, changes });
  });
  return ok({ ok: true });
});
