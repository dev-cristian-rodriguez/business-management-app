import "server-only";
import { MockS3Storage } from "./mock-s3";
import { S3Storage } from "./s3";
import type { ObjectStorage } from "./types";

export { StorageError, type ObjectStorage } from "./types";

let instance: ObjectStorage | null = null;

/** The configured object storage (singleton). STORAGE_DRIVER = "mock-s3" (default) | "s3". */
export function getStorage(): ObjectStorage {
  if (instance) return instance;
  const bucket = process.env.S3_BUCKET ?? "business-management-local";
  instance = process.env.STORAGE_DRIVER === "s3" ? new S3Storage(bucket, process.env.S3_REGION ?? "us-east-1", process.env.S3_ENDPOINT) : new MockS3Storage(bucket);
  return instance;
}

/** For tests: inject a storage implementation. */
export function setStorage(s: ObjectStorage | null) {
  instance = s;
}
