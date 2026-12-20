import "server-only";
import { randomUUID } from "node:crypto";
import type { FileKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { FEATURES, type Feature } from "@/lib/features";
import { AppError } from "@/lib/http";
import type { Actor } from "./ledger";
import { getStorage, StorageError } from "./storage";

const FEATURE_LABEL: Record<Feature, string> = { fileUploads: "La subida de archivos", pdf: "La descarga en PDF" };

/** Throws 503 FEATURE_UNAVAILABLE while a storage-backed feature is switched off. */
export function requireFeature(f: Feature) {
  if (!FEATURES[f]) throw new AppError(`${FEATURE_LABEL[f]} estará disponible pronto.`, 503, "FEATURE_UNAVAILABLE");
}

const IMAGE_TYPES = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" } as const;
type ImageMime = keyof typeof IMAGE_TYPES;
export const MAX_IMAGE_BYTES = 1_500_000;

/** Detects the real format from magic bytes — never trust the client-declared type. */
export function sniffImage(b: Uint8Array): ImageMime | null {
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  return null;
}

/** Bucket layout: businesses/{businessId}/{folder}/{uuid}.{ext} — one prefix per tenant. */
export function objectKey(businessId: string, kind: FileKind, ext: string) {
  const folder = { PRODUCT_IMAGE: "products", BUSINESS_LOGO: "logo", RECEIPT_PDF: "receipts", QUOTE_PDF: "quotes" }[kind];
  return `businesses/${businessId}/${folder}/${randomUUID()}.${ext}`;
}

function storageFailure(e: unknown): never {
  if (e instanceof StorageError) throw new AppError("El almacenamiento de archivos no está disponible en este momento.", 503, "STORAGE_UNAVAILABLE");
  throw e;
}

/** Validates and stores a product photo: PutObject first, then the metadata row (rolled back on failure). */
export async function uploadProductImage(actor: Actor, file: File) {
  requireFeature("fileUploads");
  if (file.size > MAX_IMAGE_BYTES) throw new AppError("La imagen es demasiado grande (máx. 1,5 MB)");
  const body = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(body);
  if (!mime) throw new AppError("Formato no soportado (usa JPG, PNG o WebP)");
  const storage = getStorage();
  const key = objectKey(actor.businessId, "PRODUCT_IMAGE", IMAGE_TYPES[mime]);
  await storage.put(key, body, { contentType: mime, cacheControl: "private, max-age=31536000, immutable" }).catch(storageFailure);
  try {
    const row = await prisma.storedFile.create({ data: { businessId: actor.businessId, kind: "PRODUCT_IMAGE", key, mime, size: body.byteLength, createdById: actor.userId } });
    void purgeOrphanImages(actor.businessId).catch(() => {});
    return row;
  } catch (e) {
    await storage.delete(key).catch(() => {});
    throw e;
  }
}

/** Reads a file of the given business: a presigned URL when the driver can sign, else the bytes. */
export async function openStoredFile(businessId: string, id: string) {
  const row = await prisma.storedFile.findFirst({ where: { id, businessId } });
  if (!row) return null;
  const storage = getStorage();
  const url = await storage.signedUrl(row.key, { expiresIn: 300 }).catch(storageFailure);
  if (url) return { kind: "redirect" as const, url };
  const obj = await storage.get(row.key).catch(storageFailure);
  return obj ? { kind: "body" as const, body: obj.body, contentType: obj.contentType, etag: obj.etag } : null;
}

/** Deletes metadata + object. Object deletion is best-effort (orphaned objects are harmless). */
export async function deleteStoredFiles(businessId: string, ids: (string | null | undefined)[]) {
  const list = ids.filter((x): x is string => !!x);
  if (!list.length) return;
  const rows = await prisma.storedFile.findMany({ where: { businessId, id: { in: list } }, select: { id: true, key: true } });
  await prisma.storedFile.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  await Promise.all(rows.map((r) => getStorage().delete(r.key).catch(() => {})));
}

/**
 * Uploaded photos that were never attached to a product (form abandoned) are removed after
 * `olderThanMs`. Runs opportunistically after uploads; cheap thanks to the (businessId, kind, createdAt) index.
 */
export async function purgeOrphanImages(businessId: string, olderThanMs = 24 * 3_600_000) {
  const orphans = await prisma.storedFile.findMany({
    where: { businessId, kind: "PRODUCT_IMAGE", product: null, createdAt: { lt: new Date(Date.now() - olderThanMs) } },
    select: { id: true },
    take: 100,
  });
  await deleteStoredFiles(businessId, orphans.map((o) => o.id));
  return orphans.length;
}
