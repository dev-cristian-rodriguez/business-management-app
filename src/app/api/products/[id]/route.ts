import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route, sentOnly } from "@/lib/http";
import { productUpdateSchema } from "@/lib/validators";
import { diffFields, snapshot } from "@/server/audit-diff";
import { requireApi } from "@/server/auth";
import { deleteStoredFiles } from "@/server/files";
import { audit } from "@/server/ledger";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const raw = await readJson(req);
  const data = sentOnly(productUpdateSchema.parse(raw), raw);
  if (data.unit === "SERVICE") data.trackStock = false;
  const current = await prisma.product.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!current) throw new AppError("notFound.productNotFound", 404);
  if (data.imageId && data.imageId !== current.imageId) {
    const img = await prisma.storedFile.findFirst({ where: { id: data.imageId, businessId: ctx.business.id, kind: "PRODUCT_IMAGE" } });
    if (!img) throw new AppError("files.invalidImage");
  }
  const changes = diffFields(current, data);
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data });
    if (Object.keys(changes).length) await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "product.update", id, { name: current.name, changes });
  });
  if (current.imageId && data.imageId !== undefined && data.imageId !== current.imageId) {
    await deleteStoredFiles(ctx.business.id, [current.imageId]);
  }
  return ok({ ok: true });
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const p = await prisma.product.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!p) throw new AppError("notFound.productNotFound", 404);
  await prisma.$transaction(async (tx) => {
    await tx.product.delete({ where: { id } });
    // Keep the whole record: a deleted product can be reconstructed from the activity log.
    await audit(tx, { businessId: ctx.business.id, userId: ctx.user.id }, "product.delete", id, snapshot(p));
  });
  await deleteStoredFiles(ctx.business.id, [p.imageId]);
  return new Response(null, { status: 204 });
});
