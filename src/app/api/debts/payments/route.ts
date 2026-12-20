import { ok, readJson, route } from "@/lib/http";
import { debtPaymentSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { recordDebtPayment } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi();
  const r = await recordDebtPayment({ businessId: ctx.business.id, userId: ctx.user.id }, debtPaymentSchema.parse(await readJson(req)));
  return ok({ id: r.transaction.id, remaining: r.remaining }, 201);
});
