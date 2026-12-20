import { getUiLocale } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { recurringUpdateSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { updateRecurring } from "@/server/ledger";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const input = recurringUpdateSchema.parse(await readJson(req));
  return ok(await updateRecurring({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, (await params).id, input));
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const r = await prisma.recurringExpense.deleteMany({ where: { id: (await params).id, businessId: ctx.business.id } });
  if (r.count === 0) throw new AppError("notFound.recurring", 404);
  return new Response(null, { status: 204 });
});
