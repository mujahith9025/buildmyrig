import "server-only";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { invalidatePublicCacheByTag, PUBLIC_CACHE_TAGS } from "@/lib/cache/public-cache";
import { isSupabaseConfigured } from "@/lib/env";
import {
  resolvePublicBucketObjectUrl,
  validateImageUploadPayload,
} from "@/lib/storage/image-validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import type { CategoryCreateInput, CategoryUpdateInput } from "@/lib/validation/catalogue";
import type { ComponentCategoryRow, Database } from "@/types/database.types";

export interface CategoryServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database>;
}

const CATEGORY_SELECT_COLUMNS =
  "id, slug, name, description, image_path, icon_key, display_order, is_required_in_build, allow_multiple, max_quantity, spec_schema, is_active, created_at, updated_at";

export interface CategoryDto extends ComponentCategoryRow {
  imageUrl: string | null;
}

function mapCategoryDto(row: ComponentCategoryRow): CategoryDto {
  return {
    ...row,
    imageUrl: resolvePublicBucketObjectUrl(STORAGE_BUCKETS.COMPONENT_IMAGES, row.image_path),
  };
}

export async function listCategories(
  options: { includeInactive?: boolean } = {},
  deps?: CategoryServiceDeps,
): Promise<{ configured: boolean; categories: CategoryDto[] }> {
  if (!options.includeInactive && !deps?.supabase && !isSupabaseConfigured()) {
    return { configured: false, categories: [] };
  }

  const client = options.includeInactive
    ? (deps?.adminClient ?? getSupabaseAdminClient())
    : (deps?.supabase ?? (await getSupabaseServerClient()));

  if (!client) {
    return { configured: false, categories: [] };
  }

  let query = client
    .from("component_categories")
    .select(CATEGORY_SELECT_COLUMNS)
    .order("display_order", { ascending: true });

  if (!options.includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) {
    if (options.includeInactive) {
      throw new AppError("INTERNAL_ERROR", "Unable to list component categories.", 500);
    }
    return { configured: true, categories: [] };
  }

  return {
    configured: true,
    categories: (data ?? []).map(mapCategoryDto),
  };
}

export async function createCategory(
  actor: AuthenticatedContext,
  input: CategoryCreateInput,
  deps?: CategoryServiceDeps,
): Promise<CategoryDto> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: existing } = await admin
    .from("component_categories")
    .select("id")
    .eq("slug", input.slug)
    .maybeSingle();

  if (existing) {
    throw new AppError("CONFLICT", `Category slug '${input.slug}' already exists.`, 409);
  }

  const { data: created, error } = await admin
    .from("component_categories")
    .insert({
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      icon_key: input.iconKey ?? null,
      display_order: input.displayOrder,
      is_required_in_build: input.isRequiredInBuild,
      allow_multiple: input.allowMultiple,
      max_quantity: input.maxQuantity,
      is_active: input.isActive,
      spec_schema: input.specSchema,
    })
    .select(CATEGORY_SELECT_COLUMNS)
    .single();

  if (error || !created) {
    throw new AppError("BAD_REQUEST", "Unable to create component category.", 400);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "CATEGORY_CREATED",
    entity_type: "component_categories",
    entity_id: created.id,
    after_state: { slug: created.slug, name: created.name },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.CATEGORIES);
  return mapCategoryDto(created);
}

export async function updateCategory(
  actor: AuthenticatedContext,
  categoryId: string,
  input: CategoryUpdateInput,
  deps?: CategoryServiceDeps,
): Promise<CategoryDto> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: existing } = await admin
    .from("component_categories")
    .select(CATEGORY_SELECT_COLUMNS)
    .eq("id", categoryId)
    .single();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Component category not found.", 404);
  }

  const patch: Partial<ComponentCategoryRow> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.iconKey !== undefined) patch.icon_key = input.iconKey;
  if (input.displayOrder !== undefined) patch.display_order = input.displayOrder;
  if (input.isRequiredInBuild !== undefined) patch.is_required_in_build = input.isRequiredInBuild;
  if (input.allowMultiple !== undefined) patch.allow_multiple = input.allowMultiple;
  if (input.maxQuantity !== undefined) patch.max_quantity = input.maxQuantity;
  if (input.isActive !== undefined) patch.is_active = input.isActive;
  if (input.specSchema !== undefined) patch.spec_schema = input.specSchema;

  const { data: updated, error } = await admin
    .from("component_categories")
    .update(patch)
    .eq("id", categoryId)
    .select(CATEGORY_SELECT_COLUMNS)
    .single();

  if (error || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to update category.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "CATEGORY_UPDATED",
    entity_type: "component_categories",
    entity_id: categoryId,
    before_state: {
      name: existing.name,
      display_order: existing.display_order,
      is_active: existing.is_active,
    },
    after_state: {
      name: updated.name,
      display_order: updated.display_order,
      is_active: updated.is_active,
    },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.CATEGORIES);
  return mapCategoryDto(updated);
}

export async function uploadCategoryImage(
  actor: AuthenticatedContext,
  categoryId: string,
  params: { declaredMime: string; bytes: Uint8Array },
  deps?: CategoryServiceDeps,
): Promise<CategoryDto> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const { data: existing } = await admin
    .from("component_categories")
    .select("id, image_path")
    .eq("id", categoryId)
    .single();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Category not found.", 404);
  }

  const { format, contentType } = validateImageUploadPayload({
    declaredMime: params.declaredMime,
    bytes: params.bytes,
    label: "Category image",
  });

  const ext = format === "jpeg" ? "jpg" : format;
  const objectPath = `categories/${categoryId}-${Date.now()}-${randomUUID().slice(0, 6)}.${ext}`;

  const { error: uploadErr } = await admin.storage
    .from(STORAGE_BUCKETS.COMPONENT_IMAGES)
    .upload(objectPath, params.bytes.buffer as ArrayBuffer, {
      contentType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to upload category image.", 500);
  }

  const { data: updated, error: updateErr } = await admin
    .from("component_categories")
    .update({ image_path: objectPath })
    .eq("id", categoryId)
    .select(CATEGORY_SELECT_COLUMNS)
    .single();

  if (updateErr || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to save category image path.", 500);
  }

  if (existing.image_path?.startsWith("categories/")) {
    try {
      await admin.storage.from(STORAGE_BUCKETS.COMPONENT_IMAGES).remove([existing.image_path]);
    } catch {
      // Ignore cleanup errors for missing previous objects
    }
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "CATEGORY_IMAGE_UPDATED",
    entity_type: "component_categories",
    entity_id: categoryId,
    after_state: { image_path: objectPath },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.CATEGORIES);
  return mapCategoryDto(updated);
}

/**
 * Safely deletes a category ONLY when zero dependent components reference it;
 * otherwise requires explicit deactivation instead to preserve historical referential integrity.
 */
export async function deleteOrDeactivateCategory(
  actor: AuthenticatedContext,
  categoryId: string,
  deps?: CategoryServiceDeps,
): Promise<{ action: "DELETED" | "DEACTIVATED" }> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: existing } = await admin
    .from("component_categories")
    .select("id, slug, name")
    .eq("id", categoryId)
    .single();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Category not found.", 404);
  }

  const { count } = await admin
    .from("components")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId);

  if ((count ?? 0) > 0) {
    throw new AppError(
      "CONFLICT",
      `Cannot delete '${existing.name}' because ${count} dependent component(s) reference it. Deactivate it instead.`,
      409,
    );
  }

  const { error: deleteErr } = await admin
    .from("component_categories")
    .delete()
    .eq("id", categoryId);

  if (deleteErr) {
    await admin.from("component_categories").update({ is_active: false }).eq("id", categoryId);
    return { action: "DEACTIVATED" };
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "CATEGORY_DELETED",
    entity_type: "component_categories",
    entity_id: categoryId,
    before_state: { slug: existing.slug, name: existing.name },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.CATEGORIES);
  return { action: "DELETED" };
}
