/** Minimal object-storage contract (S3 semantics). Keys are bucket-relative, e.g. "businesses/b1/products/x.webp". */
export interface ObjectStorage {
  readonly driver: "s3" | "mock-s3";
  readonly bucket: string;
  /** PutObject. Overwrites an existing key. */
  put(key: string, body: Uint8Array, opts: { contentType: string; cacheControl?: string }): Promise<{ etag: string }>;
  /** GetObject. `null` when the key doesn't exist (S3 NoSuchKey). */
  get(key: string): Promise<{ body: Uint8Array; contentType: string; etag: string } | null>;
  /** HeadObject. */
  head(key: string): Promise<{ size: number; contentType: string; etag: string } | null>;
  /** DeleteObject. Idempotent, like S3: deleting a missing key is not an error. */
  delete(key: string): Promise<void>;
  /**
   * Presigned GET URL the browser can fetch directly, or `null` when the driver can't sign
   * (the app then streams the object through /api/files/[id]).
   */
  signedUrl(key: string, opts: { expiresIn: number; filename?: string }): Promise<string | null>;
}

export class StorageError extends Error {
  constructor(
    message: string,
    public code: "NotImplemented" | "InvalidKey" | "Unavailable",
  ) {
    super(message);
  }
}

/** Rejects keys that could escape the bucket prefix or that S3 would mangle. */
export function assertKey(key: string) {
  if (!key || key.length > 512 || key.startsWith("/") || key.includes("..") || key.includes("\\") || !/^[\w\-./]+$/.test(key)) {
    throw new StorageError(`Invalid object key: ${key}`, "InvalidKey");
  }
}
