/**
 * Feature flags. Inlined at build time (NEXT_PUBLIC_*), so client and server always agree.
 *
 * - fileUploads: product photos / business logo → object storage (S3).
 * - pdf: downloadable PDF receipts and quotes, stored in object storage.
 *
 * Both default to OFF until the S3 bucket exists: the UI shows them as "Coming soon" and the
 * API answers 503 FEATURE_UNAVAILABLE. Flip to "true" once STORAGE_DRIVER=s3 is configured.
 */
export const FEATURES = {
  fileUploads: process.env.NEXT_PUBLIC_FEATURE_FILE_UPLOADS === "true",
  pdf: process.env.NEXT_PUBLIC_FEATURE_PDF === "true",
} as const;

export type Feature = keyof typeof FEATURES;
