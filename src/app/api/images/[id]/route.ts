import { prisma } from "@/lib/db";
import { AppError, route } from "@/lib/http";
import { requireApi } from "@/server/auth";

export const GET = route(async (_req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi();
  const img = await prisma.productImage.findFirst({ where: { id: (await params).id, businessId: ctx.business.id } });
  if (!img) throw new AppError("Imagen no encontrada", 404);
  return new Response(new Uint8Array(img.data), {
    headers: { "Content-Type": img.mime, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
});
