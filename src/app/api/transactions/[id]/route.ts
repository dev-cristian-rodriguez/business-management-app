import { getUiLocale } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { ok, readJson, route } from "@/lib/http";
import { transactionUpdateSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { deleteTransaction, updateTransaction } from "@/server/ledger";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi(can.deleteTransactions);
  const data = transactionUpdateSchema.parse(await readJson(req));
  await updateTransaction({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, (await params).id, data);
  return ok({ ok: true });
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.deleteTransactions);
  return ok(await deleteTransaction({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, (await params).id));
});
