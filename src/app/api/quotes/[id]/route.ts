import { prisma } from "@/lib/db";
import { AppError, route } from "@/lib/http";
import { requireApi } from "@/server/auth";

export const DELETE = route(async (_req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi();
  const r = await prisma.quote.deleteMany({ where: { id: (await params).id, businessId: ctx.business.id } });
  if (!r.count) throw new AppError("Cotización no encontrada", 404);
  return new Response(null, { status: 204 });
});
