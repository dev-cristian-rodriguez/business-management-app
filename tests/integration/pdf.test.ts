import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { createQuote, createSale } from "@/server/ledger";
import { client, newBusiness, prisma, product, sale } from "./helpers";

afterAll(() => prisma.$disconnect());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** FEATURES is read at import time, so the module graph is reloaded with the flag set. */
async function loadPdf(enabled: boolean) {
  vi.stubEnv("NEXT_PUBLIC_FEATURE_PDF", enabled ? "true" : "false");
  vi.resetModules();
  return import("@/server/pdf");
}

describe("PDF documents", () => {
  it("stays behind the feature flag", async () => {
    const { generateDocumentPdf } = await loadPdf(false);
    const e = await generateDocumentPdf({ type: "receipt", businessId: "x", id: "y", locale: "en" }).catch((x) => x);
    expect(e.status).toBe(503);
    expect(e.code).toBe("FEATURE_UNAVAILABLE");
  });

  it("renders a receipt with accents, IVA and a localized file name", async () => {
    const { actor, business } = await newBusiness("Panadería Ñandú");
    await prisma.business.update({ where: { id: business.id }, data: { taxId: "900.123.456-7", address: "Cra 7 # 12-34, Bogotá" } });
    const p = await product(actor, { name: "Pan francés ção 🥖", salePrice: 11_900, stockQty: 10 });
    await prisma.product.update({ where: { id: p.id }, data: { taxRate: 19 } });
    const c = await client(actor, "José Muñoz");
    const t = await createSale(actor, sale({ items: [{ productId: p.id, quantity: 2, unitPrice: 11_900 }], discount: 1_000, clientId: c.id }));

    const { generateDocumentPdf, pdfSafe } = await loadPdf(true);
    const es = await generateDocumentPdf({ type: "receipt", businessId: business.id, id: t.id, locale: "es" });
    const head = Buffer.from(es.bytes.slice(0, 5)).toString("latin1");
    expect(head).toBe("%PDF-");
    expect(es.bytes.byteLength).toBeGreaterThan(1_500);
    expect(es.filename).toBe(`comprobante-${t.number}.pdf`);

    const en = await generateDocumentPdf({ type: "receipt", businessId: business.id, id: t.id, locale: "en" });
    expect(en.filename).toBe(`receipt-${t.number}.pdf`);

    // Another business can't render it.
    const other = await newBusiness("Otro");
    const e = await generateDocumentPdf({ type: "receipt", businessId: other.business.id, id: t.id, locale: "en" }).catch((x) => x);
    expect(e.status).toBe(404);

    expect(pdfSafe("Ñandú ção ¿qué? €5 — ok")).toBe("Ñandú ção ¿qué? €5 — ok");
    expect(pdfSafe("Pan 🥖 ő\u2212")).toBe("Pan ? o-");
  });

  it("renders a quote on A4", async () => {
    const { actor, business } = await newBusiness();
    const p = await product(actor, { name: "Servicio técnico" });
    const q = await createQuote(actor, { clientId: null, items: [{ productId: p.id, quantity: 3, unitPrice: 10_000 }], discount: 0, notes: "Válida por 15 días", validUntil: null });
    const { generateDocumentPdf } = await loadPdf(true);
    const pdf = await generateDocumentPdf({ type: "quote", businessId: business.id, id: q.id, locale: "pt" });
    expect(Buffer.from(pdf.bytes.slice(0, 4)).toString("latin1")).toBe("%PDF");
    expect(pdf.filename).toBe(`orcamento-${q.number}.pdf`);
  });
});
