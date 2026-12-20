import { prisma } from "@/lib/db";
import { can } from "@/lib/catalog";
import { AppError, ok, readJson, route } from "@/lib/http";
import { clientSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { searchParties } from "@/server/queries";

export const POST = route(async (req) => {
  const ctx = await requireApi();
  const data = clientSchema.parse(await readJson(req));
  if (data.creditLimit != null && !can.manageCatalog(ctx.role)) throw new AppError("auth.forbidden", 403);
  return ok(await prisma.client.create({ data: { ...data, businessId: ctx.business.id } }), 201);
});

/** Picker search: ?q= matches name or phone; empty q returns the most recently active contacts. */
export const GET = route(async (req) => {
  const ctx = await requireApi();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  return ok(await searchParties(ctx.business.id, "client", q));
});
