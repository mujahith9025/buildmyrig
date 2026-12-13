import { AppError } from "@/lib/api/errors";
import { getPublicEnv } from "@/lib/env";
import type { StorageBucketName } from "@/lib/supabase/storage";

export const MAX_CATALOGUE_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type DetectedImageFormat = "jpeg" | "png" | "webp";

/**
 * Inspects binary header bytes to verify genuine JPEG, PNG, or WebP payloads.
 */
export function detectImageFormat(bytes: Uint8Array): DetectedImageFormat | null {
  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

export function validateImageUploadPayload(params: {
  declaredMime: string;
  bytes: Uint8Array;
  maxBytes?: number;
  label?: string;
}): { format: DetectedImageFormat; contentType: string } {
  const maxBytes = params.maxBytes ?? MAX_CATALOGUE_IMAGE_BYTES;
  const label = params.label ?? "Uploaded image";

  if (params.bytes.byteLength === 0) {
    throw new AppError("VALIDATION_ERROR", `${label} file is empty.`, 400);
  }
  if (params.bytes.byteLength > maxBytes) {
    throw new AppError(
      "VALIDATION_ERROR",
      `${label} must not exceed ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      400,
    );
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(params.declaredMime)) {
    throw new AppError("VALIDATION_ERROR", "Only JPEG, PNG, and WebP images are supported.", 400);
  }

  const detected = detectImageFormat(params.bytes);
  if (!detected) {
    throw new AppError(
      "VALIDATION_ERROR",
      "File signature does not match a genuine JPEG, PNG, or WebP image.",
      400,
    );
  }

  const contentType =
    detected === "jpeg" ? "image/jpeg" : detected === "png" ? "image/png" : "image/webp";

  return { format: detected, contentType };
}

export function resolvePublicBucketObjectUrl(
  bucket: StorageBucketName,
  objectPath: string | null | undefined,
): string | null {
  if (!objectPath) {
    return null;
  }
  const baseUrl = getPublicEnv().NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) {
    return null;
  }
  const cleanPath = objectPath.replace(/^\/+/, "");
  return `${baseUrl}/storage/v1/object/public/${bucket}/${cleanPath}`;
}
