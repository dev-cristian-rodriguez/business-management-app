import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { productUpdateSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { deleteStoredFiles } from "@/server/files";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const data = productUpdateSchema.parse(await readJson(req));
  if (data.unit === "SERVICE") data.trackStock = false;
  const current = await prisma.product.findFirst({ where: { id, businessId: ctx.business.id } });
  if (!current) throw new AppError("notFound.productNotFound", 404);
  if (data.imageId && data.imageId !== current.imageId) {
    const img = await prisma.storedFile.findFirst({ where: { id: data.imageId, businessId: ctx.business.id, kind: "PRODUCT_IMAGE" } });
    if (!img) throw new AppError("files.invalidImage");
  }
  await prisma.product.update({ where: { id }, data });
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
  await prisma.product.delete({ where: { id } });
  await deleteStoredFiles(ctx.business.id, [p.imageId]);
  return new Response(null, { status: 204 });
});
