import { route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { generateDocumentPdf } from "@/server/pdf";

/** Downloadable PDF (receipt). 503 FEATURE_UNAVAILABLE until object storage is configured. */
export const GET = route(async (_req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi();
  return generateDocumentPdf({ type: "receipt", businessId: ctx.business.id, id: (await params).id });
});
