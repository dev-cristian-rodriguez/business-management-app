import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { ok, readJson, route } from "@/lib/http";
import { categorySchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi(can.manageCatalog);
  const { archived: _a, ...data } = categorySchema.parse(await readJson(req));
  const max = await prisma.expenseCategory.aggregate({ where: { businessId: ctx.business.id }, _max: { sortOrder: true } });
  const category = await prisma.$transaction(async (tx) => {
    const c = await tx.expenseCategory.create({ data: { ...data, businessId: ctx.business.id, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "category.change", c.id, { name: c.name, created: true });
    return c;
  });
  return ok(category, 201);
});
