import { z } from "zod";
import { prisma } from "@/lib/db";
import { isDateKey } from "@/lib/dates";
import { AppError, ok, readJson, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

type Ctx = { params: Promise<{ id: string }> };

/** Only the due date is editable here; amounts change through transactions and payments. */
const debtUpdateSchema = z.object({
  dueDate: z.string().refine(isDateKey, "debts.invalidDueDate").nullable(),
});

/** Sets or clears a debt's due date (YYYY-MM-DD). Any member may do it; always scoped to the active business. */
export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi();
  const { id } = await params;
  const { dueDate } = debtUpdateSchema.parse(await readJson(req));
  const actor = { businessId: ctx.business.id, userId: ctx.user.id };
  const updated = await prisma.$transaction(async (tx) => {
    const debt = await tx.debt.findFirst({ where: { id, businessId: ctx.business.id }, select: { id: true, dueDate: true, description: true } });
    if (!debt) throw new AppError("debts.notFound", 404);
    if (debt.dueDate === dueDate) return debt;
    const row = await tx.debt.update({ where: { id: debt.id }, data: { dueDate }, select: { id: true, dueDate: true, description: true } });
    await audit(tx, actor, "debt.update", debt.id, { description: debt.description, changes: { dueDate: { from: debt.dueDate, to: dueDate } } });
    return row;
  });
  return ok({ id: updated.id, dueDate: updated.dueDate });
});
