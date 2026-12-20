import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertKey, type ObjectStorage } from "./types";

/**
 * Development stand-in for S3. Behaves like a bucket (keys, content types, ETags = MD5,
 * idempotent deletes, NoSuchKey → null) but writes to the local disk:
 *
 *   .data/mock-s3/<bucket>/<key>            object bytes
 *   .data/mock-s3/<bucket>/<key>.meta.json  { contentType, etag, size, lastModified }
 *
 * It also adds a little latency and logs every call, so the app is exercised as if it were
 * talking to a remote service. Swap for the real driver with STORAGE_DRIVER=s3.
 */
export class MockS3Storage implements ObjectStorage {
  readonly driver = "mock-s3" as const;
  private readonly root: string;

  constructor(
    readonly bucket: string,
    rootDir = process.env.MOCK_S3_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "mock-s3"),
    private readonly latencyMs = Number(process.env.MOCK_S3_LATENCY_MS ?? 25),
  ) {
    this.root = path.join(/* turbopackIgnore: true */ rootDir, bucket);
  }

  private file(key: string) {
    assertKey(key);
    return path.join(this.root, ...key.split("/"));
  }
  private async delay() {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, this.latencyMs * (0.5 + Math.random())));
  }
  private log(op: string, key: string, extra = "") {
    if (process.env.NODE_ENV !== "test") console.info(`[mock-s3] ${op} s3://${this.bucket}/${key}${extra}`);
  }

  async put(key: string, body: Uint8Array, opts: { contentType: string; cacheControl?: string }) {
    const f = this.file(key);
    await this.delay();
    const etag = `"${createHash("md5").update(body).digest("hex")}"`;
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, body);
    await writeFile(`${f}.meta.json`, JSON.stringify({ contentType: opts.contentType, cacheControl: opts.cacheControl ?? null, etag, size: body.byteLength, lastModified: new Date().toISOString() }));
    this.log("PutObject", key, ` (${Math.ceil(body.byteLength / 1024)} KB, ${opts.contentType})`);
    return { etag };
  }

  async head(key: string) {
    const f = this.file(key);
    await this.delay();
    try {
      const meta = JSON.parse(await readFile(`${f}.meta.json`, "utf8"));
      const s = await stat(f);
      return { size: s.size, contentType: meta.contentType as string, etag: meta.etag as string };
    } catch {
      return null;
    }
  }

  async get(key: string) {
    const f = this.file(key);
    await this.delay();
    try {
      const [body, meta] = await Promise.all([readFile(f), readFile(`${f}.meta.json`, "utf8").then(JSON.parse)]);
      this.log("GetObject", key);
      return { body: new Uint8Array(body), contentType: meta.contentType as string, etag: meta.etag as string };
    } catch {
      this.log("GetObject", key, " → NoSuchKey");
      return null;
    }
  }

  async delete(key: string) {
    const f = this.file(key);
    await this.delay();
    await Promise.all([rm(f, { force: true }), rm(`${f}.meta.json`, { force: true })]);
    this.log("DeleteObject", key);
  }

  /** The mock can't presign: objects are streamed through the authenticated /api/files route. */
  async signedUrl() {
    return null;
  }
}
