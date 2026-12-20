import { prisma } from "@/lib/db";
import { ok, readJson, route } from "@/lib/http";
import { partySchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";

export const POST = route(async (req) => {
  const ctx = await requireApi();
  const data = partySchema.parse(await readJson(req));
  return ok(await prisma.supplier.create({ data: { ...data, businessId: ctx.business.id } }), 201);
});
