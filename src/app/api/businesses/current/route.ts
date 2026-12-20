import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { ok, readJson, route, sentOnly } from "@/lib/http";
import { businessSchema } from "@/lib/validators";
import { diffFields } from "@/server/audit-diff";
import { requireApi } from "@/server/auth";
import { audit } from "@/server/ledger";

export const PATCH = route(async (req) => {
  const ctx = await requireApi(can.manageBusiness);
  const raw = await readJson(req);
  const data = sentOnly(businessSchema.partial().parse(raw), raw);
  const changes = diffFields(ctx.business, data);
  const updated = await prisma.$transaction(async (tx) => {
    const b = await tx.business.update({ where: { id: ctx.business.id }, data });
    if (Object.keys(changes).length) await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "business.update", ctx.business.id, { name: b.name, changes });
    return b;
  });
  return ok(updated);
});
