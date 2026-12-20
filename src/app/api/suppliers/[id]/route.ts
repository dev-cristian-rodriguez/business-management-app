import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { AppError, ok, readJson, route } from "@/lib/http";
import { partySchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req, { params }: Ctx) => {
  const ctx = await requireApi();
  const { id } = await params;
  const data = partySchema.partial().parse(await readJson(req));
  const r = await prisma.supplier.updateMany({ where: { id, businessId: ctx.business.id }, data });
  if (!r.count) throw new AppError("Contacto no encontrado", 404);
  return ok({ ok: true });
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const ctx = await requireApi(can.manageCatalog);
  const { id } = await params;
  const open = await prisma.debt.count({ where: { businessId: ctx.business.id, supplierId: id, status: "OPEN" } });
  if (open) throw new AppError("Tiene deudas pendientes. Sáldalas antes de eliminar el contacto.", 409);
  const r = await prisma.supplier.deleteMany({ where: { id, businessId: ctx.business.id } });
  if (!r.count) throw new AppError("Contacto no encontrado", 404);
  return new Response(null, { status: 204 });
});
