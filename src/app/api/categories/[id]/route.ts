import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { categorySchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";

export const PATCH = route(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const data = categorySchema.partial().parse(await readJson(req));
  const r = await prisma.expenseCategory.updateMany({ where: { id, businessId: ctx.business.id }, data });
  if (!r.count) throw new AppError("notFound.categoryNotFound", 404);
  return ok({ ok: true });
});
