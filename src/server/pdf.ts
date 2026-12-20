import "server-only";
import { createTranslator } from "next-intl";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type { Locale } from "@/i18n/config";
import { loadMessages } from "@/i18n/messages";
import { prisma } from "@/lib/db";
import { createFormatter } from "@/lib/format";
import { AppError } from "@/lib/http";
import { hasTax, taxBreakdown, taxTotals, type TaxLine } from "@/lib/tax";
import { requireFeature } from "./files";

/**
 * PDF receipts / quotes, rendered on the fly with pdf-lib (standard Helvetica, no font files).
 *
 * Behind the `pdf` feature flag: while it is off the routes answer 503 FEATURE_UNAVAILABLE and
 * the UI shows "Coming soon". When on, documents are generated per request and streamed; nothing
 * is stored.
 * TODO(S3): once object storage is live, also put the bytes under
 *   objectKey(businessId, "RECEIPT_PDF" | "QUOTE_PDF", "pdf") with a StoredFile row, so a
 *   document can be re-shared via a signed URL without re-rendering.
 */

export type PdfRequest = { type: "receipt" | "quote"; businessId: string; id: string; locale: Locale };
export type PdfResult = { bytes: Uint8Array; filename: string };

// ─────────────────────────── Text safety ───────────────────────────

/** Extra (non-Latin-1) characters that WinAnsi (CP1252) can encode. */
const CP1252_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const winAnsiOk = (ch: string) => {
  const c = ch.codePointAt(0)!;
  return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || CP1252_EXTRA.has(ch);
};
const REPLACE: Record<string, string> = { "\u2212": "-", "\u2010": "-", "\u2011": "-", "\u00a0": " ", "\u202f": " ", "\u2009": " ", "\u2192": "->", "\u2190": "<-", "\u2713": "v", "\u25b2": "^", "\u25bc": "v" };

/**
 * Makes any string printable with the standard Helvetica font (WinAnsi encoding): á é í ó ú ñ ç ã õ
 * ü ¿ ¡ € — pass through; other letters lose their accents (ő → o); anything else becomes "?".
 * Control characters / newlines become spaces.
 */
export function pdfSafe(input: string): string {
  let out = "";
  for (const ch of input.normalize("NFC")) {
    if (winAnsiOk(ch)) out += ch;
    else if (REPLACE[ch] !== undefined) out += REPLACE[ch];
    else if (/\s/.test(ch)) out += " ";
    else {
      const base = ch.normalize("NFD").replace(/\p{M}/gu, "");
      out += base && [...base].every(winAnsiOk) ? base : "?";
    }
  }
  return out;
}

// ─────────────────────────── Layout engine ───────────────────────────

type Align = "left" | "right" | "center";
type Style = { size?: number; bold?: boolean; muted?: boolean };
type Op =
  | ({ kind: "text"; text: string; align?: Align } & Style)
  | ({ kind: "pair"; left: string; right: string } & Style)
  | ({ kind: "cols"; cells: { text: string; align: Align; width: number }[] } & Style)
  | { kind: "rule" }
  | { kind: "gap"; h: number };

type Layout = { width: number; margin: number; base: number; fixedHeight?: number };
/** 80 mm thermal-receipt width (page height grows with the content) and A4 for quotes. */
const RECEIPT: Layout = { width: 226.77, margin: 14, base: 8.5 };
const A4: Layout = { width: 595.28, margin: 48, base: 10, fixedHeight: 841.89 };
const INK = rgb(0.07, 0.07, 0.07);
const MUTED = rgb(0.42, 0.42, 0.45);

class Renderer {
  private ops: Op[] = [];
  constructor(
    private layout: Layout,
    private fonts: { regular: PDFFont; bold: PDFFont },
  ) {}

  text(text: string, o: Style & { align?: Align } = {}) {
    if (text) this.ops.push({ kind: "text", text: pdfSafe(text), ...o });
  }
  pair(left: string, right: string, o: Style = {}) {
    this.ops.push({ kind: "pair", left: pdfSafe(left), right: pdfSafe(right), ...o });
  }
  cols(cells: { text: string; align: Align; width: number }[], o: Style = {}) {
    this.ops.push({ kind: "cols", cells: cells.map((c) => ({ ...c, text: pdfSafe(c.text) })), ...o });
  }
  rule() {
    this.ops.push({ kind: "rule" });
  }
  gap(h = 4) {
    this.ops.push({ kind: "gap", h });
  }

  private font(o: Style) {
    return o.bold ? this.fonts.bold : this.fonts.regular;
  }
  private size(o: Style) {
    return o.size ?? this.layout.base;
  }
  private lineH(o: Style) {
    return this.size(o) * 1.35;
  }
  private get inner() {
    return this.layout.width - this.layout.margin * 2;
  }

  /** Greedy word wrap; words longer than the line are hard-split. */
  private wrap(text: string, font: PDFFont, size: number, max: number): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= max) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      let rest = word;
      while (font.widthOfTextAtSize(rest, size) > max && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > max) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  /** Lays out every op into positioned draw calls (relative to the top margin). */
  private plan() {
    type Draw = { y: number; h: number; run: (page: PDFPage, top: number) => void };
    const draws: Draw[] = [];
    const { margin } = this.layout;
    const inner = this.inner;
    let y = 0;
    const put = (x: number, text: string, o: Style, align: Align, width: number) => {
      const font = this.font(o);
      const size = this.size(o);
      const w = font.widthOfTextAtSize(text, size);
      const dx = align === "right" ? width - w : align === "center" ? (width - w) / 2 : 0;
      return (page: PDFPage, top: number) => page.drawText(text, { x: x + dx, y: top, size, font, color: o.muted ? MUTED : INK });
    };
    for (const op of this.ops) {
      if (op.kind === "gap") {
        y += op.h;
      } else if (op.kind === "rule") {
        const h = this.layout.base;
        const at = y + h / 2;
        draws.push({ y: at, h: 0, run: (page, top) => page.drawLine({ start: { x: margin, y: top }, end: { x: margin + inner, y: top }, thickness: 0.6, dashArray: [2, 2], color: MUTED }) });
        y += h;
      } else if (op.kind === "text") {
        const lh = this.lineH(op);
        for (const l of this.wrap(op.text, this.font(op), this.size(op), inner)) {
          const run = put(margin, l, op, op.align ?? "left", inner);
          draws.push({ y: y + this.size(op), h: lh, run });
          y += lh;
        }
      } else if (op.kind === "pair") {
        const lh = this.lineH(op);
        const rw = this.font(op).widthOfTextAtSize(op.right, this.size(op));
        const lines = this.wrap(op.left, this.font(op), this.size(op), Math.max(40, inner - rw - 8));
        lines.forEach((l, i) => {
          const runs = [put(margin, l, op, "left", inner)];
          if (i === 0) runs.push(put(margin, op.right, op, "right", inner));
          draws.push({ y: y + this.size(op), h: lh, run: (p, t) => runs.forEach((r) => r(p, t)) });
          y += lh;
        });
      } else {
        // Each cell wraps inside its column; the row is as tall as its tallest cell.
        const lh = this.lineH(op);
        let x = margin;
        const cells = op.cells.map((c) => {
          const w = inner * c.width;
          const cell = { x, w, align: c.align, lines: this.wrap(c.text, this.font(op), this.size(op), w - 4) };
          x += w;
          return cell;
        });
        const rows = Math.max(...cells.map((c) => c.lines.length));
        for (let i = 0; i < rows; i++) {
          const runs = cells.filter((c) => c.lines[i]).map((c) => put(c.x, c.lines[i], op, c.align, c.w));
          draws.push({ y: y + this.size(op), h: lh, run: (p, t) => runs.forEach((r) => r(p, t)) });
          y += lh;
        }
      }
    }
    return { draws, height: y };
  }

  render(doc: PDFDocument) {
    const { draws, height } = this.plan();
    const { width, margin, fixedHeight } = this.layout;
    if (!fixedHeight) {
      // Receipt: one long page, as tall as the content.
      const pageH = height + margin * 2;
      const page = doc.addPage([width, pageH]);
      for (const d of draws) d.run(page, pageH - margin - d.y);
      return;
    }
    // A4: paginate, moving to a new page when the next line doesn't fit.
    const usable = fixedHeight - margin * 2;
    let page = doc.addPage([width, fixedHeight]);
    let offset = 0;
    for (const d of draws) {
      if (d.y - offset > usable) {
        page = doc.addPage([width, fixedHeight]);
        offset = d.y - d.h * 0.8;
      }
      d.run(page, fixedHeight - margin - (d.y - offset));
    }
  }
}

// ─────────────────────────── Documents ───────────────────────────

type Business = { name: string; taxId: string | null; phone: string | null; address: string | null };
type Line = { name: string; unit: string; quantity: number; unitPrice: number; subtotal: number };

/** Translate function for one namespace (messages are loaded untyped, so keys are plain strings). */
type T = (key: string, values?: Record<string, string | number>) => string;

/** Translators bound to the requested locale; works outside a Next.js request (tests, jobs). */
async function translators(locale: Locale) {
  const messages = await loadMessages(locale);
  const ns = (namespace: string) => createTranslator({ locale, messages, namespace }) as unknown as T;
  return { tr: ns("transactions"), tq: ns("quotes"), tc: ns("catalog"), tcommon: ns("common") };
}
type Translators = Awaited<ReturnType<typeof translators>>;

function header(r: Renderer, b: Business, t: Translators, big: number) {
  r.text(b.name, { bold: true, size: big, align: "center" });
  if (b.taxId) r.text(t.tr("receipt.taxId", { taxId: b.taxId }), { align: "center" });
  if (b.address) r.text(b.address, { align: "center" });
  if (b.phone) r.text(t.tr("receipt.phone", { phone: b.phone }), { align: "center" });
  r.rule();
}

function items(r: Renderer, lines: Line[], t: Translators, fmt: ReturnType<typeof createFormatter>) {
  for (const i of lines) {
    r.text(i.name, { bold: true });
    r.pair(`${fmt.qty(i.quantity)} ${t.tc(`unitShort.${i.unit}`)} x ${fmt.cop(i.unitPrice)}`, fmt.cop(i.subtotal), { muted: false });
  }
}

function taxes(r: Renderer, lines: TaxLine[], t: Translators, fmt: ReturnType<typeof createFormatter>) {
  if (!hasTax(lines)) return;
  const sum = taxTotals(lines);
  r.rule();
  r.text(t.tr("receipt.tax.title"), { bold: true });
  const cols = (a: string, b: string, c: string, o: Style = {}) =>
    r.cols(
      [
        { text: a, align: "left", width: 0.3 },
        { text: b, align: "right", width: 0.4 },
        { text: c, align: "right", width: 0.3 },
      ],
      o,
    );
  cols(t.tr("receipt.tax.rate"), t.tr("receipt.tax.base"), t.tr("receipt.tax.iva"), { muted: true });
  for (const l of lines) cols(l.rate === 0 ? t.tr("receipt.tax.exempt") : `${l.rate}%`, fmt.cop(l.base), fmt.cop(l.tax));
  cols(t.tr("receipt.tax.total"), fmt.cop(sum.base), fmt.cop(sum.tax), { bold: true });
  r.text(t.tr("receipt.tax.included"), { muted: true, size: 7 });
}

async function receipt(req: PdfRequest, r: Renderer, t: Translators, fmt: ReturnType<typeof createFormatter>) {
  const tx = await prisma.transaction.findFirst({
    where: { id: req.id, businessId: req.businessId },
    include: {
      business: { select: { name: true, taxId: true, phone: true, address: true } },
      client: { select: { name: true } },
      supplier: { select: { name: true } },
      createdBy: { select: { name: true } },
      items: { orderBy: { id: "asc" } },
      payments: true,
      debt: { select: { balance: true } },
    },
  });
  if (!tx) throw new AppError("notFound.transaction", 404);
  const lines = tx.items.map((i) => ({ ...i, quantity: i.quantity.toNumber() }));
  const title = t.tr(`receipt.title.${tx.type === "INCOME" ? (tx.origin === "DEBT_PAYMENT" ? "payment" : "sale") : "expense"}`);

  header(r, tx.business, t, 12);
  r.text(t.tr("receipt.heading", { title, number: String(tx.number) }), { bold: true });
  r.text(fmt.longDateTime(tx.occurredAt));
  const party = tx.client ?? tx.supplier;
  if (party) r.text(t.tr(tx.client ? "receipt.client" : "receipt.supplier", { name: party.name }));
  if (tx.createdBy) r.text(t.tr("receipt.servedBy", { name: tx.createdBy.name }));
  r.rule();
  if (lines.length) items(r, lines, t, fmt);
  else r.text(tx.description);
  r.rule();
  if (tx.discount) {
    r.pair(t.tcommon("subtotal"), fmt.cop(tx.subtotal));
    r.pair(t.tcommon("discount"), `-${fmt.cop(tx.discount)}`);
  }
  r.pair(t.tr("receipt.total"), fmt.cop(tx.amount), { bold: true, size: 11 });
  if (tx.status === "CREDIT") r.pair(t.tr("receipt.balanceDue"), fmt.cop(tx.debt?.balance ?? tx.amount));
  else for (const p of tx.payments) r.pair(t.tc(`methodShort.${p.method}`), fmt.cop(p.amount));
  if (tx.type === "INCOME" && lines.length) taxes(r, taxBreakdown(lines, tx.discount), t, fmt);
  r.rule();
  r.text(t.tr("receipt.thanks"), { align: "center" });
  if (tx.type === "INCOME") r.text(t.tr("receipt.notInvoice"), { align: "center", muted: true, size: 7 });
  return { filename: `${t.tr("pdf.receiptFilename")}-${tx.number}.pdf`, title: t.tr("receipt.heading", { title, number: String(tx.number) }) };
}

async function quote(req: PdfRequest, r: Renderer, t: Translators, fmt: ReturnType<typeof createFormatter>) {
  const q = await prisma.quote.findFirst({
    where: { id: req.id, businessId: req.businessId },
    include: {
      business: { select: { name: true, taxId: true, phone: true, address: true } },
      client: { select: { name: true, phone: true, document: true } },
      createdBy: { select: { name: true } },
      items: { orderBy: { id: "asc" }, include: { product: { select: { taxRate: true } } } },
    },
  });
  if (!q) throw new AppError("notFound.quote", 404);
  const lines = q.items.map((i) => ({ ...i, quantity: i.quantity.toNumber(), taxRate: i.product?.taxRate ?? 0 }));

  header(r, q.business, t, 16);
  r.gap(4);
  r.text(t.tq("detail.title", { number: String(q.number) }), { bold: true, size: 13 });
  r.text(fmt.date(q.createdAt));
  if (q.validUntil) r.text(t.tq("detail.validUntil", { date: fmt.date(q.validUntil) }));
  r.text(`${t.tq("detail.client")}: ${q.client?.name ?? t.tq("detail.noClient")}`);
  if (q.createdBy) r.text(t.tr("receipt.servedBy", { name: q.createdBy.name }));
  r.rule();
  r.cols(
    [
      { text: t.tq("detail.product"), align: "left", width: 0.5 },
      { text: t.tq("detail.qtyShort"), align: "right", width: 0.14 },
      { text: t.tq("detail.price"), align: "right", width: 0.18 },
      { text: t.tcommon("subtotal"), align: "right", width: 0.18 },
    ],
    { bold: true },
  );
  for (const i of lines) {
    r.cols([
      { text: i.name, align: "left", width: 0.5 },
      { text: `${fmt.qty(i.quantity)} ${t.tc(`unitShort.${i.unit}`)}`, align: "right", width: 0.14 },
      { text: fmt.cop(i.unitPrice), align: "right", width: 0.18 },
      { text: fmt.cop(i.subtotal), align: "right", width: 0.18 },
    ]);
  }
  r.rule();
  if (q.discount) {
    r.pair(t.tcommon("subtotal"), fmt.cop(q.subtotal));
    r.pair(t.tcommon("discount"), `-${fmt.cop(q.discount)}`);
  }
  r.pair(t.tr("receipt.total"), fmt.cop(q.total), { bold: true, size: 13 });
  taxes(r, taxBreakdown(lines, q.discount), t, fmt);
  if (q.notes) {
    r.rule();
    r.text(q.notes);
  }
  r.rule();
  r.text(t.tr("receipt.notInvoice"), { align: "center", muted: true, size: 8 });
  return { filename: `${t.tr("pdf.quoteFilename")}-${q.number}.pdf`, title: t.tq("detail.title", { number: String(q.number) }) };
}

/** Renders a receipt (80 mm) or quote (A4) of the given business in the user's language. */
export async function generateDocumentPdf(req: PdfRequest): Promise<PdfResult> {
  requireFeature("pdf");
  const [t, doc] = await Promise.all([translators(req.locale), PDFDocument.create()]);
  const fmt = createFormatter(req.locale);
  const fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  const r = new Renderer(req.type === "receipt" ? RECEIPT : A4, fonts);
  const meta = req.type === "receipt" ? await receipt(req, r, t, fmt) : await quote(req, r, t, fmt);
  r.render(doc);
  doc.setTitle(pdfSafe(meta.title));
  doc.setCreator("Business Management");
  doc.setLanguage(req.locale);
  return { bytes: await doc.save(), filename: meta.filename };
}

/** Streams a generated PDF as a download (ASCII fallback name + RFC 5987 UTF-8 name). */
export function pdfResponse({ bytes, filename }: PdfResult) {
  const ascii = filename.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "");
  return new Response(new Blob([bytes as BlobPart], { type: "application/pdf" }), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, no-store",
    },
  });
}
