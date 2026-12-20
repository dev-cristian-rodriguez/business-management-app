import "server-only";
import { StorageError, type ObjectStorage } from "./types";

/**
 * Real Amazon S3 driver — placeholder until the bucket exists.
 *
 * To enable:
 *   1. npm i @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
 *   2. Set STORAGE_DRIVER=s3, S3_BUCKET, S3_REGION (and S3_ENDPOINT for R2/MinIO), plus
 *      AWS credentials (env vars or an instance role). Keep the bucket private.
 *   3. Implement the methods below (sketch in the comments), then turn on
 *      NEXT_PUBLIC_FEATURE_FILE_UPLOADS / NEXT_PUBLIC_FEATURE_PDF.
 *
 *   const s3 = new S3Client({ region, endpoint, forcePathStyle: !!endpoint });
 *   put:       s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType, CacheControl }))
 *   get:       s3.send(new GetObjectCommand({ Bucket, Key }))  → NoSuchKey ⇒ null
 *   head:      s3.send(new HeadObjectCommand({ Bucket, Key })) → NotFound ⇒ null
 *   delete:    s3.send(new DeleteObjectCommand({ Bucket, Key }))
 *   signedUrl: getSignedUrl(s3, new GetObjectCommand({ Bucket, Key, ResponseContentDisposition }), { expiresIn })
 *
 * The rest of the app only talks to the ObjectStorage interface, so nothing else changes.
 */
export class S3Storage implements ObjectStorage {
  readonly driver = "s3" as const;

  constructor(
    readonly bucket: string,
    readonly region: string,
    readonly endpoint?: string,
  ) {}

  private notReady(): never {
    throw new StorageError("S3 driver is not implemented yet. Use STORAGE_DRIVER=mock-s3 until the bucket is configured.", "NotImplemented");
  }
  async put(): Promise<{ etag: string }> {
    this.notReady();
  }
  async get(): Promise<null> {
    this.notReady();
  }
  async head(): Promise<null> {
    this.notReady();
  }
  async delete(): Promise<void> {
    this.notReady();
  }
  async signedUrl(): Promise<string | null> {
    this.notReady();
  }
}
