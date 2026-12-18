import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const STORAGE_BUCKETS = {
  COMPONENT_IMAGES: "component-images",
  SHOP_ASSETS: "shop-assets",
  USER_AVATARS: "user-avatars",
  BUILD_ATTACHMENTS: "build-attachments",
  BUILD_REPORTS: "build-reports",
  SHOP_VERIFICATION_DOCS: "shop-verification-docs",
} as const;

export type StorageBucketName = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export const PUBLIC_STORAGE_BUCKETS: ReadonlySet<StorageBucketName> = new Set([
  STORAGE_BUCKETS.COMPONENT_IMAGES,
  STORAGE_BUCKETS.SHOP_ASSETS,
]);

/**
 * Resolves a public CDN URL for assets stored in public buckets (`component-images`, `shop-assets`).
 * Private buckets must always use server-generated signed URLs.
 */
export function getPublicStorageUrl(
  bucket: typeof STORAGE_BUCKETS.COMPONENT_IMAGES | typeof STORAGE_BUCKETS.SHOP_ASSETS,
  objectPath: string | null | undefined,
): string | null {
  if (!objectPath) {
    return null;
  }
  const client = getSupabaseBrowserClient();
  if (!client) {
    return null;
  }
  const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}
