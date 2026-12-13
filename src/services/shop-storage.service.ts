import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  buildShopMediaObjectPath,
  isOwnedShopStoragePath,
  resolveShopAssetPublicUrl,
  validateShopMediaUpload,
} from "@/lib/storage/shop-media";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import type { Database } from "@/types/database.types";

export interface ShopStorageDeps {
  adminClient?: SupabaseClient<Database>;
}

export interface ShopAssetUploadResult {
  assetType: "logo" | "banner" | "gallery";
  objectPath: string;
  publicUrl: string | null;
}

export async function uploadShopMediaAsset(
  context: AuthenticatedContext,
  params: {
    assetType: string;
    declaredMime: string;
    bytes: Uint8Array;
  },
  deps?: ShopStorageDeps,
): Promise<ShopAssetUploadResult> {
  const scoped = assertShopPermission(context, "SHOP_STORAGE_UPLOAD");
  const validated = validateShopMediaUpload(params);

  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const objectPath = buildShopMediaObjectPath(scoped.shopId, validated.assetType, validated.format);

  const { data: currentShop, error: shopErr } = await admin
    .from("shops")
    .select("logo_path, banner_path")
    .eq("id", scoped.shopId)
    .is("deleted_at", null)
    .single();

  if (shopErr || !currentShop) {
    throw new AppError("NOT_FOUND", "Authorized shop record not found.", 404);
  }

  const { error: uploadError } = await admin.storage
    .from(STORAGE_BUCKETS.SHOP_ASSETS)
    .upload(objectPath, params.bytes.buffer as ArrayBuffer, {
      contentType: validated.contentType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw new AppError("INTERNAL_ERROR", "Failed to store uploaded shop image.", 500);
  }

  if (validated.assetType === "logo" || validated.assetType === "banner") {
    const columnPatch =
      validated.assetType === "logo" ? { logo_path: objectPath } : { banner_path: objectPath };
    const previousPath =
      validated.assetType === "logo" ? currentShop.logo_path : currentShop.banner_path;

    const { error: updateErr } = await admin
      .from("shops")
      .update(columnPatch)
      .eq("id", scoped.shopId);

    if (updateErr) {
      throw new AppError("INTERNAL_ERROR", "Failed to link uploaded asset to shop profile.", 500);
    }

    if (isOwnedShopStoragePath(scoped.shopId, previousPath) && previousPath !== objectPath) {
      try {
        await admin.storage.from(STORAGE_BUCKETS.SHOP_ASSETS).remove([previousPath!]);
      } catch {
        // Non-blocking cleanup when previous asset no longer exists in storage
      }
    }
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_MEDIA_UPLOADED",
    entity_type: "shops",
    entity_id: scoped.shopId,
    after_state: { assetType: validated.assetType, objectPath },
  });

  return {
    assetType: validated.assetType,
    objectPath,
    publicUrl: resolveShopAssetPublicUrl(objectPath),
  };
}
