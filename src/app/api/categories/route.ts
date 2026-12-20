import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { ok, readJson, route } from "@/lib/http";
import { categorySchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";

export const POST = route(async (req) => {
  const ctx = await requireApi(can.manageCatalog);
  const { archived: _a, ...data } = categorySchema.parse(await readJson(req));
  const max = await prisma.expenseCategory.aggregate({ where: { businessId: ctx.business.id }, _max: { sortOrder: true } });
  return ok(await prisma.expenseCategory.create({ data: { ...data, businessId: ctx.business.id, sortOrder: (max._max.sortOrder ?? 0) + 1 } }), 201);
});
