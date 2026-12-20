import { getUiLocale } from "@/i18n/server";
import { ok, route } from "@/lib/http";
import { AppError } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { requireFeature, uploadProductImage } from "@/server/files";

/** Upload a (client-side resized) product photo to object storage. Multipart: file. */
export const POST = route(async (req) => {
  requireFeature("fileUploads");
  const ctx = await requireApi();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("files.imageRequired");
  const row = await uploadProductImage({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, file);
  return ok({ id: row.id }, 201);
});
