import { getUiLocale } from "@/i18n/server";
import { ok, readJson, route } from "@/lib/http";
import { expenseSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { createExpense } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi();
  const t = await createExpense({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, expenseSchema.parse(await readJson(req)));
  return ok({ id: t.id, number: t.number, amount: t.amount }, 201);
});
