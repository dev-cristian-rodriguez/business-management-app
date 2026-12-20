import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MockS3Storage } from "@/server/storage/mock-s3";
import { newBusiness, prisma, product } from "./helpers";

// 1×1 PNG
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "mock-s3-"));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
  await prisma.$disconnect();
});

describe("mock S3 driver", () => {
  it("behaves like a bucket: put/head/get/delete, NoSuchKey → null, idempotent delete", async () => {
    const s3 = new MockS3Storage("test-bucket", dir, 0);
    const { etag } = await s3.put("businesses/b1/products/a.png", PNG, { contentType: "image/png" });
    expect(etag).toMatch(/^"[a-f0-9]{32}"$/);
    expect(await s3.head("businesses/b1/products/a.png")).toMatchObject({ size: PNG.byteLength, contentType: "image/png", etag });
    const obj = await s3.get("businesses/b1/products/a.png");
    expect(Buffer.from(obj!.body).equals(Buffer.from(PNG))).toBe(true);
    await s3.delete("businesses/b1/products/a.png");
    await s3.delete("businesses/b1/products/a.png");
    expect(await s3.get("businesses/b1/products/a.png")).toBeNull();
    expect(await s3.signedUrl()).toBeNull();
  });
  it("rejects keys that could escape the bucket", async () => {
    const s3 = new MockS3Storage("test-bucket", dir, 0);
    await expect(s3.put("../etc/passwd", PNG, { contentType: "text/plain" })).rejects.toThrow(/Invalid object key/);
    await expect(s3.get("/abs/key")).rejects.toThrow(/Invalid object key/);
  });
});

describe("file service", () => {
  it("is gated by the feature flag (503 FEATURE_UNAVAILABLE)", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_FEATURE_FILE_UPLOADS", "");
    const files = await import("@/server/files");
    const { actor } = await newBusiness();
    const e = await files.uploadProductImage(actor, new File([PNG], "a.png", { type: "image/png" })).catch((x) => x);
    expect(e.status).toBe(503);
    expect(e.code).toBe("FEATURE_UNAVAILABLE");
    vi.unstubAllEnvs();
  });

  it("when enabled: sniffs content, stores under the tenant prefix, cleans orphans", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_FEATURE_FILE_UPLOADS", "true");
    vi.stubEnv("MOCK_S3_DIR", dir);
    vi.stubEnv("MOCK_S3_LATENCY_MS", "0");
    const files = await import("@/server/files");
    const { getStorage } = await import("@/server/storage");
    const { actor, business } = await newBusiness();

    const lying = new File([new TextEncoder().encode("<svg onload=alert(1)>")], "x.png", { type: "image/png" });
    await expect(files.uploadProductImage(actor, lying)).rejects.toThrow("files.unsupportedFormat");

    const row = await files.uploadProductImage(actor, new File([PNG], "a.webp", { type: "image/webp" }));
    expect(row.mime).toBe("image/png"); // real type, not the declared one
    expect(row.key).toMatch(new RegExp(`^businesses/${business.id}/products/[0-9a-f-]+\\.png$`));
    expect(await getStorage().head(row.key)).not.toBeNull();

    const opened = await files.openStoredFile(business.id, row.id);
    expect(opened?.kind).toBe("body");
    expect(await files.openStoredFile("another-business", row.id)).toBeNull(); // tenant-scoped

    // attached images survive cleanup; unattached old ones are purged
    const p = await product(actor);
    await prisma.product.update({ where: { id: p.id }, data: { imageId: row.id } });
    const orphan = await files.uploadProductImage(actor, new File([PNG], "b.png", { type: "image/png" }));
    expect(await files.purgeOrphanImages(business.id, -1)).toBe(1);
    expect(await prisma.storedFile.findUnique({ where: { id: orphan.id } })).toBeNull();
    expect(await getStorage().head(orphan.key)).toBeNull();
    expect(await prisma.storedFile.findUnique({ where: { id: row.id } })).not.toBeNull();
    vi.unstubAllEnvs();
  });
});
