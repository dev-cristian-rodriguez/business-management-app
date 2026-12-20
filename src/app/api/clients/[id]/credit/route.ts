import { AppError, ok, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { getClientCredit } from "@/server/queries";

type Ctx = { params: Promise<{ id: string }> };

/** `{ creditLimit, outstanding, available }` for the sale flow's "Available credit" hint. */
export const GET = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi();
  const credit = await getClientCredit(ctx.business.id, (await params).id);
  if (!credit) throw new AppError("notFound.contact", 404);
  return ok(credit);
});
