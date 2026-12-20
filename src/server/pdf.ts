import "server-only";
import { AppError } from "@/lib/http";
import { requireFeature } from "./files";

/**
 * PDF receipts / quotes — planned, behind the `pdf` feature flag.
 *
 * Intended flow once S3 exists:
 *   1. Render the document (e.g. @react-pdf/renderer or a headless browser) from the same data
 *      as /transacciones/[id]/comprobante.
 *   2. getStorage().put(objectKey(businessId, "RECEIPT_PDF", "pdf"), bytes, { contentType: "application/pdf" })
 *      and record a StoredFile row (so it can be re-downloaded / shared without re-rendering).
 *   3. Redirect to getStorage().signedUrl(key, { expiresIn: 300, filename }).
 *
 * Until then the endpoints answer 503 FEATURE_UNAVAILABLE and the UI shows "Coming soon";
 * printing from the browser ("Imprimir" → Save as PDF) keeps working.
 */
export async function generateDocumentPdf(_doc: { type: "receipt" | "quote"; businessId: string; id: string }): Promise<never> {
  requireFeature("pdf");
  throw new AppError("La generación de PDF aún no está implementada.", 501, "NOT_IMPLEMENTED");
}
