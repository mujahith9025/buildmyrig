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
import {
  applyComponentOrFilter,
  applyNumericGteFilter,
  fetchCandidateRows,
} from "@/lib/supabase/search-query";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import {
  assessCompatibilityReadiness,
  assertNoCommercialFields,
  validateSpecsForCategory,
  type CompatibilityReadiness,
  type ComponentApprovalActionInput,
  type ComponentUpsertInput,
} from "@/lib/validation/catalogue";
import {
  validateBulkComponentEntry,
  type BulkImportPayloadInput,
} from "@/lib/validation/catalogue-bulk";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import {
  buildPostgrestComponentSearchOr,
  matchesComponentSearchTokens,
} from "@/lib/validation/search";
import type {
  ComponentApprovalStatus,
  ComponentCategoryRow,
  ComponentImageRow,
  ComponentRow,
  Database,
  ShopItemAvailability,
} from "@/types/database.types";

export interface CatalogueServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database>;
}

export interface ComponentImageDto extends ComponentImageRow {
  url: string | null;
}

export interface AdminComponentView extends ComponentRow {
  category: Pick<ComponentCategoryRow, "id" | "slug" | "name"> | null;
  images: ComponentImageDto[];
  compatibilityReadiness: CompatibilityReadiness;
}

export interface PublicComponentShopAvailability {
  shopId: string;
  shopSlug: string;
  shopName: string;
  status: ShopItemAvailability | "NOT_STOCKED";
  selectable: boolean;
}

export interface PublicComponentDto {
  id: string;
  slug: string;
  skuCode: string;
  brand: string;
  modelName: string;
  shortSpecSummary: string | null;
  description: string | null;
  warrantyText: string | null;
  category: { id: string; slug: string; name: string };
  socket: string | null;
  ddrGeneration: string | null;
  formFactor: string | null;
  tdpWatts: number | null;
  peakWatts: number | null;
  wattageRating: number | null;
  hasIgpu: boolean | null;
  lengthMm: number | null;
  heightMm: number | null;
  specs: Record<string, unknown>;
  compatibilityReadiness: CompatibilityReadiness;
  primaryImageUrl: string | null;
  images: Array<{
    id: string;
    url: string | null;
    altText: string | null;
    displayOrder: number;
    isPrimary: boolean;
  }>;
  shopAvailability?: PublicComponentShopAvailability | null;
}

export interface PublicCatalogueResult extends PaginatedResult<PublicComponentDto> {
  shopContext?: { id: string; slug: string; name: string } | null;
}

export interface PaginatedResult<T> {
  configured: boolean;
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

function mapImages(rows: ComponentImageRow[]): ComponentImageDto[] {
  return [...rows]
    .sort(
      (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order,
    )
    .map((img) => ({
      ...img,
      url: resolvePublicBucketObjectUrl(STORAGE_BUCKETS.COMPONENT_IMAGES, img.storage_path),
    }));
}

const COMPONENT_IMAGE_SELECT_COLUMNS =
  "id, component_id, storage_path, alt_text, display_order, is_primary, width, height, created_at";

const PUBLIC_COMPONENT_SELECT_COLUMNS =
  "id, category_id, slug, sku_code, brand, model_name, short_spec_summary, description, warranty_text, socket, ddr_generation, form_factor, tdp_watts, peak_watts, wattage_rating, has_igpu, length_mm, height_mm, specs";

type PublicComponentSourceRow = Pick<
  ComponentRow,
  | "id"
  | "category_id"
  | "slug"
  | "sku_code"
  | "brand"
  | "model_name"
  | "short_spec_summary"
  | "description"
  | "warranty_text"
  | "socket"
  | "ddr_generation"
  | "form_factor"
  | "tdp_watts"
  | "peak_watts"
  | "wattage_rating"
  | "has_igpu"
  | "length_mm"
  | "height_mm"
  | "specs"
>;

function toCoreFields(row: PublicComponentSourceRow) {
  return {
    socket: row.socket,
    ddrGeneration: row.ddr_generation,
    formFactor: row.form_factor,
    tdpWatts: row.tdp_watts,
    peakWatts: row.peak_watts,
    wattageRating: row.wattage_rating,
    hasIgpu: row.has_igpu,
    lengthMm: row.length_mm,
    heightMm: row.height_mm,
  };
}

export async function listComponentsForAdmin(
  filter: {
    categoryId?: string;
    approvalStatus?: ComponentApprovalStatus | "ALL";
    brand?: string;
    q?: string;
    incompleteOnly?: boolean;
    page?: number;
    pageSize?: number;
  },
  deps?: CatalogueServiceDeps,
): Promise<PaginatedResult<AdminComponentView>> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;

  let query = admin
    .from("components")
    .select("*", { count: "exact" })
    .order("updated_at", { ascending: false });

  if (filter.categoryId) query = query.eq("category_id", filter.categoryId);
  if (filter.approvalStatus && filter.approvalStatus !== "ALL") {
    query = query.eq("approval_status", filter.approvalStatus);
    if (filter.approvalStatus !== "ARCHIVED") {
      query = query.is("deleted_at", null);
    }
  } else {
    query = query.is("deleted_at", null);
  }
  if (filter.brand?.trim()) query = query.ilike("brand", `%${filter.brand.trim()}%`);

  const qTrimmed = filter.q?.trim() ?? "";
  const requiresPostFilter = Boolean(qTrimmed || filter.incompleteOnly);
  if (qTrimmed) {
    query = applyComponentOrFilter(query, buildPostgrestComponentSearchOr(qTrimmed));
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let components: ComponentRow[] = [];
  let sqlCount: number | null = null;
  if (requiresPostFilter) {
    const fetched = await fetchCandidateRows<ComponentRow>(query, 5000);
    if (fetched.error) {
      throw new AppError("INTERNAL_ERROR", "Unable to query master components.", 500);
    }
    components = fetched.data;
  } else {
    const { data: rows, count, error } = await query.range(from, to);
    if (error) {
      throw new AppError("INTERNAL_ERROR", "Unable to query master components.", 500);
    }
    components = rows ?? [];
    sqlCount = count ?? null;
  }

  const { data: catRows } = await admin.from("component_categories").select("id, slug, name");
  const catMap = new Map<string, Pick<ComponentCategoryRow, "id" | "slug" | "name">>();
  for (const cat of catRows ?? []) catMap.set(cat.id, cat);

  if (requiresPostFilter) {
    if (qTrimmed) {
      components = components.filter((c) => {
        const cat = catMap.get(c.category_id);
        const hay = `${c.brand} ${c.model_name} ${c.sku_code} ${c.slug} ${c.short_spec_summary ?? ""} ${cat?.name ?? ""} ${cat?.slug ?? ""}`;
        return matchesComponentSearchTokens(hay, qTrimmed);
      });
    }
    if (filter.incompleteOnly) {
      components = components.filter(
        (c) =>
          !assessCompatibilityReadiness(
            catMap.get(c.category_id)?.slug ?? "",
            toCoreFields(c),
            c.specs ?? {},
          ).ready,
      );
    }
  }

  const total = requiresPostFilter ? components.length : (sqlCount ?? components.length);
  const pagedComponents = requiresPostFilter ? components.slice(from, to + 1) : components;

  const imgRes =
    pagedComponents.length > 0
      ? await admin
          .from("component_images")
          .select(COMPONENT_IMAGE_SELECT_COLUMNS)
          .in(
            "component_id",
            pagedComponents.map((c) => c.id),
          )
      : { data: [] as ComponentImageRow[], error: null };

  const imgMap = new Map<string, ComponentImageRow[]>();
  for (const img of imgRes.data ?? []) {
    const list = imgMap.get(img.component_id) ?? [];
    list.push(img);
    imgMap.set(img.component_id, list);
  }

  const enriched: AdminComponentView[] = pagedComponents.map((comp) => {
    const category = catMap.get(comp.category_id) ?? null;
    const readiness = assessCompatibilityReadiness(
      category?.slug ?? "",
      toCoreFields(comp),
      comp.specs ?? {},
    );
    return {
      ...comp,
      category,
      images: mapImages(imgMap.get(comp.id) ?? []),
      compatibilityReadiness: readiness,
    };
  });

  return {
    configured: true,
    items: enriched,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getComponentDetailForAdmin(
  componentId: string,
  deps?: CatalogueServiceDeps,
): Promise<AdminComponentView> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const { data: comp, error } = await admin
    .from("components")
    .select("*")
    .eq("id", componentId)
    .single();

  if (error || !comp) {
    throw new AppError("NOT_FOUND", "Component record not found.", 404);
  }

  const [catRes, imgRes] = await Promise.all([
    admin
      .from("component_categories")
      .select("id, slug, name")
      .eq("id", comp.category_id)
      .maybeSingle(),
    admin
      .from("component_images")
      .select(COMPONENT_IMAGE_SELECT_COLUMNS)
      .eq("component_id", comp.id),
  ]);

  const category = catRes.data ?? null;
  return {
    ...comp,
    category,
    images: mapImages(imgRes.data ?? []),
    compatibilityReadiness: assessCompatibilityReadiness(
      category?.slug ?? "",
      toCoreFields(comp),
      comp.specs ?? {},
    ),
  };
}

export async function createOrProposeComponent(
  actor: AuthenticatedContext,
  input: ComponentUpsertInput,
  options: { isShopProposal: boolean },
  deps?: CatalogueServiceDeps,
): Promise<AdminComponentView> {
  assertNoCommercialFields(input);
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: category, error: catErr } = await admin
    .from("component_categories")
    .select("id, slug, name, is_active")
    .eq("id", input.categoryId)
    .single();

  if (catErr || !category) {
    throw new AppError("NOT_FOUND", "Selected component category does not exist.", 404);
  }

  const validatedSpecs = validateSpecsForCategory(category.slug, input.specs);
  const readiness = assessCompatibilityReadiness(category.slug, input, validatedSpecs);

  if (!options.isShopProposal && input.isActive && !readiness.ready) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Cannot publish active component missing compatibility attributes: ${readiness.missingAttributes.join(", ")}.`,
      400,
    );
  }

  const { data: duplicateSku } = await admin
    .from("components")
    .select("id")
    .or(`sku_code.eq.${input.skuCode},slug.eq.${input.slug}`)
    .maybeSingle();

  if (duplicateSku) {
    throw new AppError(
      "CONFLICT",
      "A component with this SKU code or slug already exists in the catalogue.",
      409,
    );
  }

  const approvalStatus: ComponentApprovalStatus = options.isShopProposal
    ? "PENDING_APPROVAL"
    : "APPROVED";
  const isActive = options.isShopProposal ? false : input.isActive;

  const { data: created, error } = await admin
    .from("components")
    .insert({
      category_id: input.categoryId,
      slug: input.slug,
      sku_code: input.skuCode,
      brand: input.brand,
      model_name: input.modelName,
      short_spec_summary: input.shortSpecSummary ?? null,
      description: input.description ?? null,
      warranty_text: input.warrantyText ?? null,
      socket: input.socket ?? null,
      ddr_generation: input.ddrGeneration ?? null,
      form_factor: input.formFactor ?? null,
      tdp_watts: input.tdpWatts ?? null,
      peak_watts: input.peakWatts ?? null,
      wattage_rating: input.wattageRating ?? null,
      has_igpu: input.hasIgpu ?? null,
      length_mm: input.lengthMm ?? null,
      height_mm: input.heightMm ?? null,
      specs: validatedSpecs,
      approval_status: approvalStatus,
      submitted_by_shop_id: options.isShopProposal ? actor.shopId : null,
      is_active: isActive,
    })
    .select("*")
    .single();

  if (error || !created) {
    throw new AppError("INTERNAL_ERROR", "Unable to store component record.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: options.isShopProposal ? "COMPONENT_PROPOSED_BY_SHOP" : "COMPONENT_CREATED",
    entity_type: "components",
    entity_id: created.id,
    after_state: { sku_code: created.sku_code, approval_status: approvalStatus },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.COMPONENTS);
  return getComponentDetailForAdmin(created.id, deps);
}

export async function updateMasterComponent(
  actor: AuthenticatedContext,
  componentId: string,
  input: ComponentUpsertInput,
  deps?: CatalogueServiceDeps,
): Promise<AdminComponentView> {
  assertNoCommercialFields(input);
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: existing } = await admin
    .from("components")
    .select("*")
    .eq("id", componentId)
    .single();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Component record not found.", 404);
  }

  const { data: category } = await admin
    .from("component_categories")
    .select("id, slug")
    .eq("id", input.categoryId)
    .single();

  if (!category) {
    throw new AppError("NOT_FOUND", "Selected category not found.", 404);
  }

  const validatedSpecs = validateSpecsForCategory(category.slug, input.specs);
  const readiness = assessCompatibilityReadiness(category.slug, input, validatedSpecs);

  if (input.isActive && existing.approval_status === "APPROVED" && !readiness.ready) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Cannot keep active component with missing compatibility fields: ${readiness.missingAttributes.join(", ")}.`,
      400,
    );
  }

  const { error } = await admin
    .from("components")
    .update({
      category_id: input.categoryId,
      slug: input.slug,
      sku_code: input.skuCode,
      brand: input.brand,
      model_name: input.modelName,
      short_spec_summary: input.shortSpecSummary ?? null,
      description: input.description ?? null,
      warranty_text: input.warrantyText ?? null,
      socket: input.socket ?? null,
      ddr_generation: input.ddrGeneration ?? null,
      form_factor: input.formFactor ?? null,
      tdp_watts: input.tdpWatts ?? null,
      peak_watts: input.peakWatts ?? null,
      wattage_rating: input.wattageRating ?? null,
      has_igpu: input.hasIgpu ?? null,
      length_mm: input.lengthMm ?? null,
      height_mm: input.heightMm ?? null,
      specs: validatedSpecs,
      is_active: input.isActive,
    })
    .eq("id", componentId);

  if (error) {
    throw new AppError("BAD_REQUEST", "Could not update component record.", 400);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "COMPONENT_UPDATED",
    entity_type: "components",
    entity_id: componentId,
    before_state: { sku_code: existing.sku_code, is_active: existing.is_active },
    after_state: { sku_code: input.skuCode, is_active: input.isActive },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.COMPONENTS);
  return getComponentDetailForAdmin(componentId, deps);
}

export async function reviewComponentStatus(
  actor: AuthenticatedContext,
  componentId: string,
  input: ComponentApprovalActionInput,
  deps?: CatalogueServiceDeps,
): Promise<AdminComponentView> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const detail = await getComponentDetailForAdmin(componentId, deps);

  let patch: Partial<ComponentRow> = {};
  let auditAction = "";

  if (input.action === "APPROVE") {
    if (!detail.compatibilityReadiness.ready) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Cannot approve component missing required compatibility attributes: ${detail.compatibilityReadiness.missingAttributes.join(", ")}.`,
        400,
      );
    }
    patch = {
      approval_status: "APPROVED",
      is_active: true,
      rejection_reason: null,
      deleted_at: null,
    };
    auditAction = "COMPONENT_APPROVED";
  } else if (input.action === "REJECT") {
    patch = { approval_status: "REJECTED", is_active: false, rejection_reason: input.reason ?? "" };
    auditAction = "COMPONENT_REJECTED";
  } else if (input.action === "ARCHIVE") {
    patch = { approval_status: "ARCHIVED", is_active: false, deleted_at: new Date().toISOString() };
    auditAction = "COMPONENT_ARCHIVED";
  } else if (input.action === "ACTIVATE") {
    if (detail.approval_status !== "APPROVED" || !detail.compatibilityReadiness.ready) {
      throw new AppError(
        "CONFLICT",
        "Only approved components with complete compatibility specs can be activated.",
        409,
      );
    }
    patch = { is_active: true, deleted_at: null };
    auditAction = "COMPONENT_ACTIVATED";
  } else {
    patch = { is_active: false };
    auditAction = "COMPONENT_DEACTIVATED";
  }

  const { error } = await admin.from("components").update(patch).eq("id", componentId);
  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to update component governance status.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: auditAction,
    entity_type: "components",
    entity_id: componentId,
    before_state: { approval_status: detail.approval_status, is_active: detail.is_active },
    after_state: { ...patch, reason: input.reason ?? null },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.COMPONENTS);
  return getComponentDetailForAdmin(componentId, deps);
}

export async function uploadComponentImage(
  actor: AuthenticatedContext,
  componentId: string,
  params: { declaredMime: string; bytes: Uint8Array; altText?: string; isPrimary?: boolean },
  deps?: CatalogueServiceDeps,
): Promise<ComponentImageDto[]> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const detail = await getComponentDetailForAdmin(componentId, deps);

  const { format, contentType } = validateImageUploadPayload({
    declaredMime: params.declaredMime,
    bytes: params.bytes,
    label: "Component image",
  });

  const ext = format === "jpeg" ? "jpg" : format;
  const objectPath = `components/${componentId}/${Date.now()}-${randomUUID().slice(0, 6)}.${ext}`;

  const { error: uploadErr } = await admin.storage
    .from(STORAGE_BUCKETS.COMPONENT_IMAGES)
    .upload(objectPath, params.bytes.buffer as ArrayBuffer, {
      contentType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to upload component image.", 500);
  }

  const setPrimary = Boolean(params.isPrimary || detail.images.length === 0);
  if (setPrimary) {
    await admin
      .from("component_images")
      .update({ is_primary: false })
      .eq("component_id", componentId);
  }

  await admin.from("component_images").insert({
    component_id: componentId,
    storage_path: objectPath,
    alt_text: params.altText ?? `${detail.brand} ${detail.model_name}`,
    display_order: detail.images.length,
    is_primary: setPrimary,
  });

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "COMPONENT_IMAGE_UPLOADED",
    entity_type: "component_images",
    entity_id: componentId,
    after_state: { objectPath, isPrimary: setPrimary },
  });

  const updated = await getComponentDetailForAdmin(componentId, deps);
  return updated.images;
}

export async function setPrimaryComponentImage(
  actor: AuthenticatedContext,
  componentId: string,
  imageId: string,
  deps?: CatalogueServiceDeps,
): Promise<ComponentImageDto[]> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: targetImg } = await admin
    .from("component_images")
    .select("id")
    .eq("id", imageId)
    .eq("component_id", componentId)
    .maybeSingle();

  if (!targetImg) {
    throw new AppError("NOT_FOUND", "Component image not found.", 404);
  }

  await admin
    .from("component_images")
    .update({ is_primary: false })
    .eq("component_id", componentId);

  await admin
    .from("component_images")
    .update({ is_primary: true })
    .eq("id", imageId)
    .eq("component_id", componentId);

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "COMPONENT_PRIMARY_IMAGE_SET",
    entity_type: "component_images",
    entity_id: imageId,
  });

  const updated = await getComponentDetailForAdmin(componentId, deps);
  return updated.images;
}

export async function removeComponentImage(
  actor: AuthenticatedContext,
  componentId: string,
  imageId: string,
  deps?: CatalogueServiceDeps,
): Promise<ComponentImageDto[]> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const { data: targetImg } = await admin
    .from("component_images")
    .select("id, storage_path")
    .eq("id", imageId)
    .eq("component_id", componentId)
    .maybeSingle();

  if (!targetImg) {
    throw new AppError("NOT_FOUND", "Component image not found.", 404);
  }

  await admin.from("component_images").delete().eq("id", imageId).eq("component_id", componentId);

  if (targetImg.storage_path.startsWith(`components/${componentId}/`)) {
    try {
      await admin.storage.from(STORAGE_BUCKETS.COMPONENT_IMAGES).remove([targetImg.storage_path]);
    } catch {
      // Ignore cleanup errors for missing storage objects
    }
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "COMPONENT_IMAGE_REMOVED",
    entity_type: "component_images",
    entity_id: imageId,
  });

  const updated = await getComponentDetailForAdmin(componentId, deps);
  return updated.images;
}

function mapPublicDto(
  row: PublicComponentSourceRow,
  category: Pick<ComponentCategoryRow, "id" | "slug" | "name">,
  images: ComponentImageDto[],
  shopAvailability?: PublicComponentShopAvailability | null,
): PublicComponentDto {
  const primary = images.find((i) => i.is_primary) ?? images[0] ?? null;

  return assertCustomerPricePrivacy<PublicComponentDto>({
    id: row.id,
    slug: row.slug,
    skuCode: row.sku_code,
    brand: row.brand,
    modelName: row.model_name,
    shortSpecSummary: row.short_spec_summary,
    description: row.description,
    warrantyText: row.warranty_text,
    category,
    socket: row.socket,
    ddrGeneration: row.ddr_generation,
    formFactor: row.form_factor,
    tdpWatts: row.tdp_watts,
    peakWatts: row.peak_watts,
    wattageRating: row.wattage_rating,
    hasIgpu: row.has_igpu,
    lengthMm: row.length_mm,
    heightMm: row.height_mm,
    specs: row.specs ?? {},
    compatibilityReadiness: assessCompatibilityReadiness(
      category.slug,
      toCoreFields(row),
      row.specs ?? {},
    ),
    primaryImageUrl: primary?.url ?? null,
    images: images.map((img) => ({
      id: img.id,
      url: img.url,
      altText: img.alt_text,
      displayOrder: img.display_order,
      isPrimary: img.is_primary,
    })),
    ...(shopAvailability !== undefined ? { shopAvailability } : {}),
  });
}

async function resolveShopAvailabilityContext(
  supabase: SupabaseClient<Database>,
  shopSlug: string | undefined,
  componentIds: string[],
): Promise<{
  shop: { id: string; slug: string; name: string } | null;
  byComponentId: Map<string, PublicComponentShopAvailability>;
}> {
  const empty = { shop: null, byComponentId: new Map<string, PublicComponentShopAvailability>() };
  if (!shopSlug?.trim()) {
    return empty;
  }

  const { data: shop } = await supabase
    .from("shops")
    .select("id, slug, name")
    .eq("slug", shopSlug.trim())
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!shop) {
    return empty;
  }

  const byComponentId = new Map<string, PublicComponentShopAvailability>();
  if (componentIds.length === 0) {
    return { shop, byComponentId };
  }

  const stockRows: Array<{
    component_id: string;
    availability_status: ShopItemAvailability;
    is_enabled: boolean;
    approval_status: string;
  }> = [];

  for (let i = 0; i < componentIds.length; i += 100) {
    const idChunk = componentIds.slice(i, i + 100);
    const { data: chunkRows } = await supabase
      .from("shop_components")
      .select("component_id, availability_status, is_enabled, approval_status")
      .eq("shop_id", shop.id)
      .in("component_id", idChunk);
    if (chunkRows) {
      stockRows.push(
        ...(chunkRows as Array<{
          component_id: string;
          availability_status: ShopItemAvailability;
          is_enabled: boolean;
          approval_status: string;
        }>),
      );
    }
  }

  const rowMap = new Map(stockRows.map((r) => [r.component_id, r]));
  for (const componentId of componentIds) {
    const rec = rowMap.get(componentId);
    let status: ShopItemAvailability | "NOT_STOCKED" = "NOT_STOCKED";
    let selectable = false;

    if (rec && rec.approval_status === "APPROVED") {
      if (!rec.is_enabled) {
        status =
          rec.availability_status === "DISCONTINUED" ? "DISCONTINUED" : "TEMPORARILY_UNAVAILABLE";
      } else {
        status = rec.availability_status;
        selectable = status === "AVAILABLE" || status === "LIMITED";
      }
    }

    byComponentId.set(componentId, {
      shopId: shop.id,
      shopSlug: shop.slug,
      shopName: shop.name,
      status,
      selectable,
    });
  }

  return { shop, byComponentId };
}

/**
 * Customer/Public paginated search and filter across APPROVED + ACTIVE components (ZERO prices).
 * Enriches items with selected-shop availability when `filter.shop` is provided.
 */
export async function listPublicCatalogueComponents(
  filter: {
    category?: string;
    brand?: string;
    socket?: string;
    ddr?: string;
    formFactor?: string;
    chipset?: string;
    minCapacityGb?: number;
    minWattage?: number;
    minVramGb?: number;
    storageInterface?: string;
    coolerType?: "ALL" | "AIR" | "AIO" | "CUSTOM_LOOP";
    availability?: "ALL" | "AVAILABLE_ONLY";
    shop?: string;
    sort?: "brand_asc" | "brand_desc" | "model_asc" | "wattage_desc" | "tdp_asc" | "newest";
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
  deps?: CatalogueServiceDeps,
): Promise<PublicCatalogueResult> {
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 18;

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      configured: false,
      items: [],
      shopContext: null,
      pagination: { page, pageSize, total: 0, totalPages: 1 },
    };
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return {
      configured: false,
      items: [],
      shopContext: null,
      pagination: { page, pageSize, total: 0, totalPages: 1 },
    };
  }

  const { data: activeCategories } = await supabase
    .from("component_categories")
    .select("id, slug, name")
    .eq("is_active", true);

  const catList = activeCategories ?? [];
  const catById = new Map(catList.map((c) => [c.id, c]));
  const matchedCategory = filter.category
    ? catList.find((c) => c.slug === filter.category)
    : undefined;

  if (filter.category && !matchedCategory) {
    return {
      configured: true,
      items: [],
      shopContext: null,
      pagination: { page, pageSize, total: 0, totalPages: 1 },
    };
  }

  let query = supabase
    .from("components")
    .select(PUBLIC_COMPONENT_SELECT_COLUMNS, { count: "exact" })
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null);

  switch (filter.sort) {
    case "brand_desc":
      query = query.order("brand", { ascending: false });
      break;
    case "model_asc":
      query = query.order("model_name", { ascending: true });
      break;
    case "wattage_desc":
      query = query.order("wattage_rating", { ascending: false });
      break;
    case "tdp_asc":
      query = query.order("tdp_watts", { ascending: true });
      break;
    case "newest":
      query = query.order("created_at", { ascending: false });
      break;
    default:
      query = query.order("brand", { ascending: true });
      break;
  }

  if (matchedCategory) query = query.eq("category_id", matchedCategory.id);
  if (filter.brand?.trim()) query = query.ilike("brand", `%${filter.brand.trim()}%`);
  if (filter.socket?.trim()) query = query.eq("socket", filter.socket.trim());
  if (filter.ddr?.trim()) query = query.eq("ddr_generation", filter.ddr.trim());
  if (filter.formFactor?.trim()) query = query.eq("form_factor", filter.formFactor.trim());
  query = applyNumericGteFilter(query, "wattage_rating", filter.minWattage);

  const qTrimmed = filter.q?.trim() ?? "";
  const chipsetLower = filter.chipset?.trim().toLowerCase();
  const ifaceLower = filter.storageInterface?.trim().toLowerCase();
  const minCap = filter.minCapacityGb;
  const minWattage = filter.minWattage;
  const minVramGb = filter.minVramGb;
  const coolerType = filter.coolerType && filter.coolerType !== "ALL" ? filter.coolerType : null;

  const hasPostSqlFilter = Boolean(
    qTrimmed ||
    chipsetLower ||
    ifaceLower ||
    minCap !== undefined ||
    minWattage !== undefined ||
    minVramGb !== undefined ||
    coolerType ||
    filter.availability === "AVAILABLE_ONLY",
  );

  if (qTrimmed) {
    const matchedCatIds = catList
      .filter((c) => {
        const qToks = qTrimmed.toLowerCase().split(/\s+/).filter(Boolean);
        const catText = `${c.name} ${c.slug}`.toLowerCase();
        return qToks.some((t) => t.length >= 2 && catText.includes(t));
      })
      .map((c) => c.id);
    query = applyComponentOrFilter(query, buildPostgrestComponentSearchOr(qTrimmed, matchedCatIds));
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let candidateRows: PublicComponentSourceRow[] = [];
  let sqlCount: number | null = null;

  if (hasPostSqlFilter) {
    const fetched = await fetchCandidateRows<PublicComponentSourceRow>(query, 5000);
    if (fetched.error) {
      return {
        configured: true,
        items: [],
        shopContext: null,
        pagination: { page, pageSize, total: 0, totalPages: 1 },
      };
    }
    candidateRows = fetched.data;
  } else {
    const { data: rows, count, error } = await query.range(from, to);
    if (error || !rows) {
      return {
        configured: true,
        items: [],
        shopContext: null,
        pagination: { page, pageSize, total: 0, totalPages: 1 },
      };
    }
    candidateRows = rows as PublicComponentSourceRow[];
    sqlCount = count ?? null;
  }

  const specFilteredRows = candidateRows.filter((row) => {
    const cat = catById.get(row.category_id);
    if (!cat) return false;
    const specs = row.specs ?? {};
    if (qTrimmed) {
      const specsText = Object.entries(specs)
        .map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(" ") : String(v ?? "")}`)
        .join(" ");
      const hay = `${row.brand} ${row.model_name} ${row.sku_code} ${row.short_spec_summary ?? ""} ${row.socket ?? ""} ${row.ddr_generation ?? ""} ${row.form_factor ?? ""} ${cat.name} ${cat.slug} ${specsText}`;
      if (!matchesComponentSearchTokens(hay, qTrimmed)) return false;
    }
    if (chipsetLower) {
      if (
        !String(specs.chipset ?? "")
          .toLowerCase()
          .includes(chipsetLower)
      ) {
        return false;
      }
    }
    if (ifaceLower) {
      if (
        !String(specs.interface ?? "")
          .toLowerCase()
          .includes(ifaceLower)
      ) {
        return false;
      }
    }
    if (minCap !== undefined) {
      const cap =
        typeof specs.totalCapacityGb === "number"
          ? specs.totalCapacityGb
          : typeof specs.capacityGb === "number"
            ? specs.capacityGb
            : 0;
      if (cap < minCap) return false;
    }
    if (minWattage !== undefined) {
      if ((row.wattage_rating ?? 0) < minWattage) return false;
    }
    if (minVramGb !== undefined) {
      const vram = typeof specs.vramGb === "number" ? specs.vramGb : 0;
      if (vram < minVramGb) return false;
    }
    if (coolerType) {
      if (specs.coolerType !== coolerType) return false;
    }
    return true;
  });

  let finalFilteredRows = specFilteredRows;
  let preResolvedShop: Awaited<ReturnType<typeof resolveShopAvailabilityContext>> | null = null;

  if (filter.availability === "AVAILABLE_ONLY" && filter.shop?.trim()) {
    preResolvedShop = await resolveShopAvailabilityContext(
      supabase,
      filter.shop,
      specFilteredRows.map((r) => r.id),
    );
    if (preResolvedShop.shop) {
      finalFilteredRows = specFilteredRows.filter(
        (row) => preResolvedShop!.byComponentId.get(row.id)?.selectable === true,
      );
    }
  }

  const total = hasPostSqlFilter
    ? finalFilteredRows.length
    : (sqlCount ?? finalFilteredRows.length);
  const pagedRows = hasPostSqlFilter ? finalFilteredRows.slice(from, to + 1) : finalFilteredRows;
  const pagedIds = pagedRows.map((r) => r.id);

  const [{ data: imgRows }, shopResolution] = await Promise.all([
    pagedIds.length > 0
      ? supabase
          .from("component_images")
          .select(COMPONENT_IMAGE_SELECT_COLUMNS)
          .in("component_id", pagedIds)
      : Promise.resolve({ data: [] as ComponentImageRow[] }),
    preResolvedShop
      ? Promise.resolve(preResolvedShop)
      : resolveShopAvailabilityContext(supabase, filter.shop, pagedIds),
  ]);

  const imgMap = new Map<string, ComponentImageRow[]>();
  for (const img of imgRows ?? []) {
    const list = imgMap.get(img.component_id) ?? [];
    list.push(img);
    imgMap.set(img.component_id, list);
  }

  const items: PublicComponentDto[] = pagedRows.map((row) =>
    mapPublicDto(
      row,
      catById.get(row.category_id)!,
      mapImages(imgMap.get(row.id) ?? []),
      shopResolution.shop ? (shopResolution.byComponentId.get(row.id) ?? null) : undefined,
    ),
  );

  return {
    configured: true,
    items: assertCustomerPricePrivacy(items),
    shopContext: shopResolution.shop,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getPublicComponentBySlug(
  slug: string,
  deps?: CatalogueServiceDeps & { shopSlug?: string },
): Promise<PublicComponentDto | null> {
  if (!deps?.supabase && !isSupabaseConfigured()) {
    return null;
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return null;
  }

  const { data: comp } = await supabase
    .from("components")
    .select(PUBLIC_COMPONENT_SELECT_COLUMNS)
    .eq("slug", slug)
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!comp) {
    return null;
  }

  const [catRes, imgRes, shopResolution] = await Promise.all([
    supabase
      .from("component_categories")
      .select("id, slug, name, is_active")
      .eq("id", comp.category_id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("component_images")
      .select(COMPONENT_IMAGE_SELECT_COLUMNS)
      .eq("component_id", comp.id),
    resolveShopAvailabilityContext(supabase, deps?.shopSlug, [comp.id]),
  ]);

  if (!catRes.data) {
    return null;
  }

  const dto = mapPublicDto(
    comp,
    catRes.data,
    mapImages(imgRes.data ?? []),
    shopResolution.shop ? (shopResolution.byComponentId.get(comp.id) ?? null) : undefined,
  );
  return assertCustomerPricePrivacy(dto);
}

export interface BulkImportSummary {
  totalRequested: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  errors: Array<{ skuCode: string; slug: string; message: string }>;
}

/**
 * Bulk-imports curated master catalogue records with strict compatibility, price-privacy, and audit enforcement.
 */
export async function adminBulkImportComponents(
  actor: AuthenticatedContext,
  input: BulkImportPayloadInput,
  deps?: CatalogueServiceDeps,
): Promise<BulkImportSummary> {
  assertNoCommercialFields(input);
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: categories, error: catErr } = await admin
    .from("component_categories")
    .select("id, slug, is_active");

  if (catErr || !categories) {
    throw new AppError("INTERNAL_ERROR", "Unable to resolve component categories.", 500);
  }

  const categoryIdBySlug = new Map<string, string>();
  for (const cat of categories) {
    categoryIdBySlug.set(cat.slug, cat.id);
  }

  const skuCodes = Array.from(new Set(input.items.map((item) => item.skuCode)));
  const slugs = Array.from(new Set(input.items.map((item) => item.slug)));

  const [existingBySkuRes, existingBySlugRes] = await Promise.all([
    admin.from("components").select("id, sku_code, slug").in("sku_code", skuCodes),
    admin.from("components").select("id, sku_code, slug").in("slug", slugs),
  ]);

  const existingBySku = new Map<string, { id: string; sku_code: string; slug: string }>();
  const existingBySlug = new Map<string, { id: string; sku_code: string; slug: string }>();
  for (const row of existingBySkuRes.data ?? []) {
    existingBySku.set(row.sku_code, row);
    existingBySlug.set(row.slug, row);
  }
  for (const row of existingBySlugRes.data ?? []) {
    existingBySku.set(row.sku_code, row);
    existingBySlug.set(row.slug, row);
  }

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: BulkImportSummary["errors"] = [];
  const toInsert: Array<Record<string, unknown>> = [];

  for (const rawItem of input.items) {
    const categoryId = categoryIdBySlug.get(rawItem.categorySlug);
    if (!categoryId) {
      errors.push({
        skuCode: rawItem.skuCode,
        slug: rawItem.slug,
        message: `Unknown category slug '${rawItem.categorySlug}'.`,
      });
      continue;
    }

    let validated: ReturnType<typeof validateBulkComponentEntry>;
    try {
      validated = validateBulkComponentEntry(rawItem);
    } catch (err) {
      errors.push({
        skuCode: rawItem.skuCode,
        slug: rawItem.slug,
        message: err instanceof Error ? err.message : "Validation failed.",
      });
      continue;
    }

    if (rawItem.isActive && !validated.ready) {
      errors.push({
        skuCode: rawItem.skuCode,
        slug: rawItem.slug,
        message: `Missing required compatibility attributes: ${validated.missingAttributes.join(", ")}.`,
      });
      continue;
    }

    const rowPayload = {
      category_id: categoryId,
      slug: rawItem.slug,
      sku_code: rawItem.skuCode,
      brand: rawItem.brand,
      model_name: rawItem.modelName,
      short_spec_summary: rawItem.shortSpecSummary ?? null,
      description: rawItem.description ?? null,
      warranty_text: rawItem.warrantyText ?? null,
      socket: rawItem.socket ?? null,
      ddr_generation: rawItem.ddrGeneration ?? null,
      form_factor: rawItem.formFactor ?? null,
      tdp_watts: rawItem.tdpWatts ?? null,
      peak_watts: rawItem.peakWatts ?? null,
      wattage_rating: rawItem.wattageRating ?? null,
      has_igpu: rawItem.hasIgpu ?? null,
      length_mm: rawItem.lengthMm ?? null,
      height_mm: rawItem.heightMm ?? null,
      specs: validated.validatedSpecs,
      approval_status: "APPROVED" as const,
      rejection_reason: null,
      is_active: rawItem.isActive,
      deleted_at: null,
    };

    const existing = existingBySku.get(rawItem.skuCode) ?? existingBySlug.get(rawItem.slug);
    if (existing) {
      if (input.onDuplicate === "SKIP") {
        skippedCount += 1;
        continue;
      }
      const { error: updateErr } = await admin
        .from("components")
        .update(rowPayload)
        .eq("id", existing.id);
      if (updateErr) {
        errors.push({
          skuCode: rawItem.skuCode,
          slug: rawItem.slug,
          message: "Failed updating existing component record.",
        });
      } else {
        updatedCount += 1;
      }
      continue;
    }

    existingBySku.set(rawItem.skuCode, {
      id: "pending",
      sku_code: rawItem.skuCode,
      slug: rawItem.slug,
    });
    existingBySlug.set(rawItem.slug, {
      id: "pending",
      sku_code: rawItem.skuCode,
      slug: rawItem.slug,
    });
    toInsert.push(rowPayload);
  }

  for (let i = 0; i < toInsert.length; i += 50) {
    const chunk = toInsert.slice(i, i + 50);
    const { data: insertedRows, error: insertErr } = await admin
      .from("components")
      .insert(chunk as never)
      .select("id");
    if (insertErr) {
      for (const item of chunk) {
        errors.push({
          skuCode: String(item.sku_code ?? ""),
          slug: String(item.slug ?? ""),
          message: "Batch insert failed for component.",
        });
      }
    } else {
      createdCount += insertedRows?.length ?? chunk.length;
    }
  }

  if (createdCount > 0 || updatedCount > 0) {
    await admin.from("audit_logs").insert({
      actor_user_id: actor.userId,
      actor_role: actor.role,
      action: "COMPONENT_BULK_IMPORTED",
      entity_type: "components",
      after_state: {
        totalRequested: input.items.length,
        createdCount,
        updatedCount,
        skippedCount,
        failedCount: errors.length,
      },
    });
    invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.COMPONENTS);
  }

  return {
    totalRequested: input.items.length,
    createdCount,
    updatedCount,
    skippedCount,
    failedCount: errors.length,
    errors,
  };
}
