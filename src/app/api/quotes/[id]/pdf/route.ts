import { getUiLocale } from "@/i18n/server";
import { route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { requireFeature } from "@/server/files";
import { generateDocumentPdf, pdfResponse } from "@/server/pdf";

/** Downloadable PDF quote. 503 FEATURE_UNAVAILABLE while the `pdf` flag is off. */
export const GET = route(async (_req, { params }: { params: Promise<{ id: string }> }) => {
  requireFeature("pdf");
  const ctx = await requireApi();
  return pdfResponse(await generateDocumentPdf({ type: "quote", businessId: ctx.business.id, id: (await params).id, locale: await getUiLocale() }));
});
