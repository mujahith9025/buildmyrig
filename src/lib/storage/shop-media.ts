import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/api/errors";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_CATALOGUE_IMAGE_BYTES,
  detectImageFormat,
  resolvePublicBucketObjectUrl,
  validateImageUploadPayload,
  type DetectedImageFormat,
} from "@/lib/storage/image-validation";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";

export const MAX_SHOP_MEDIA_BYTES = MAX_CATALOGUE_IMAGE_BYTES;
export const ALLOWED_SHOP_MEDIA_MIME = ALLOWED_IMAGE_MIME_TYPES;

export type ShopAssetKind = "logo" | "banner" | "gallery";

export { detectImageFormat };
export type { DetectedImageFormat };

export function validateShopMediaUpload(params: {
  assetType: string;
  declaredMime: string;
  bytes: Uint8Array;
}): { assetType: ShopAssetKind; format: DetectedImageFormat; contentType: string } {
  if (
    params.assetType !== "logo" &&
    params.assetType !== "banner" &&
    params.assetType !== "gallery"
  ) {
    throw new AppError("VALIDATION_ERROR", "Unsupported shop media asset category.", 400);
  }

  const { format, contentType } = validateImageUploadPayload({
    declaredMime: params.declaredMime,
    bytes: params.bytes,
    maxBytes: MAX_SHOP_MEDIA_BYTES,
    label: "Shop image",
  });

  return {
    assetType: params.assetType,
    format,
    contentType,
  };
}

export function buildShopMediaObjectPath(
  shopId: string,
  assetType: ShopAssetKind,
  format: DetectedImageFormat,
): string {
  const ext = format === "jpeg" ? "jpg" : format;
  return `${shopId}/${assetType}-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
}

export function isOwnedShopStoragePath(
  shopId: string,
  objectPath: string | null | undefined,
): boolean {
  if (!objectPath) return false;
  return objectPath.startsWith(`${shopId}/`) && !objectPath.includes("..");
}

export function resolveShopAssetPublicUrl(objectPath: string | null | undefined): string | null {
  return resolvePublicBucketObjectUrl(STORAGE_BUCKETS.SHOP_ASSETS, objectPath);
}
