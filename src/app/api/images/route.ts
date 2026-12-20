import { prisma } from "@/lib/db";
import { AppError, ok, route } from "@/lib/http";
import { requireApi } from "@/server/auth";

const MAX = 1_500_000;
const TYPES = ["image/webp", "image/jpeg", "image/png"];

/** Upload a (client-side resized) product image. Stored in Postgres; served by /api/images/[id]. */
export const POST = route(async (req) => {
  const ctx = await requireApi();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("Adjunta una imagen");
  if (!TYPES.includes(file.type)) throw new AppError("Formato no soportado (usa JPG, PNG o WebP)");
  if (file.size > MAX) throw new AppError("La imagen es demasiado grande (máx. 1,5 MB)");
  const img = await prisma.productImage.create({ data: { businessId: ctx.business.id, mime: file.type, data: Buffer.from(await file.arrayBuffer()) } });
  return ok({ id: img.id }, 201);
});
