import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { ok, readJson, route } from "@/lib/http";
import { businessSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";

export const PATCH = route(async (req) => {
  const ctx = await requireApi(can.manageBusiness);
  const data = businessSchema.partial().parse(await readJson(req));
  return ok(await prisma.business.update({ where: { id: ctx.business.id }, data }));
});
