import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { invalidatePublicCacheByTag, PUBLIC_CACHE_TAGS } from "@/lib/cache/public-cache";
import { resolveShopAssetPublicUrl } from "@/lib/storage/shop-media";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ShopMemberAddInput,
  ShopMemberUpdateInput,
  ShopProfileUpdateInput,
} from "@/lib/validation/shop";
import type {
  Database,
  NotificationRow,
  ProfileRow,
  ShopMemberRole,
  ShopRow,
} from "@/types/database.types";

export interface ShopServiceDeps {
  supabase?: SupabaseClient<Database>;
  adminClient?: SupabaseClient<Database>;
}

export interface ShopProfileView {
  shop: ShopRow;
  logoUrl: string | null;
  bannerUrl: string | null;
  memberRole: ShopMemberRole;
  completion: {
    percentage: number;
    completedCount: number;
    totalChecks: number;
    missingItems: string[];
  };
}

export interface ShopDashboardSummary {
  shop: ShopRow;
  logoUrl: string | null;
  memberRole: ShopMemberRole;
  completion: ShopProfileView["completion"];
  memberCount: number;
  optionalModules: {
    inventory: { available: boolean; count: number | null; note: string };
    enquiries: { available: boolean; count: number | null; note: string };
  };
  recentNotifications: NotificationRow[];
}

export interface ShopMemberView {
  id: string;
  shopId: string;
  userId: string;
  memberRole: ShopMemberRole;
  isActive: boolean;
  isPrimaryOwner: boolean;
  fullName: string;
  email: string;
  phone: string | null;
  createdAt: string;
}

async function resolveClients(deps?: ShopServiceDeps) {
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase environment variables must be configured.",
      503,
    );
  }
  return { supabase, admin };
}

export function computeShopProfileCompletion(shop: ShopRow): ShopProfileView["completion"] {
  const checks: Array<{ label: string; ok: boolean }> = [
    { label: "Shop display name", ok: Boolean(shop.name?.trim()) },
    { label: "Business description", ok: Boolean(shop.description?.trim()) },
    {
      label: "Address & PIN code",
      ok: Boolean(shop.address_line1?.trim() && shop.pincode?.trim()),
    },
    { label: "WhatsApp business number", ok: Boolean(shop.whatsapp_number?.trim()) },
    {
      label: "Fulfillment modes",
      ok: Array.isArray(shop.fulfillment_modes) && shop.fulfillment_modes.length > 0,
    },
    { label: "Operating hours", ok: Object.keys(shop.business_hours ?? {}).length > 0 },
    { label: "Shop logo image", ok: Boolean(shop.logo_path) },
    { label: "Shop banner image", ok: Boolean(shop.banner_path) },
  ];

  const completedCount = checks.filter((c) => c.ok).length;
  const totalChecks = checks.length;
  const percentage = Math.round((completedCount / totalChecks) * 100);
  const missingItems = checks.filter((c) => !c.ok).map((c) => c.label);

  return {
    percentage,
    completedCount,
    totalChecks,
    missingItems,
  };
}

async function probeShopScopedModuleCount(
  admin: SupabaseClient<Database>,
  tableName: "shop_components" | "enquiries",
  shopId: string,
  scheduledLabel: string,
): Promise<{ available: boolean; count: number | null; note: string }> {
  try {
    const untyped = admin as unknown as {
      from: (table: string) => {
        select: (
          cols: string,
          opts: { count: "exact"; head: true },
        ) => {
          eq: (col: string, val: string) => Promise<{ count: number | null; error: unknown }>;
        };
      };
    };

    const { count, error } = await untyped
      .from(tableName)
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId);

    if (error) {
      return {
        available: false,
        count: null,
        note: `${tableName} module pending (${scheduledLabel}).`,
      };
    }
    return {
      available: true,
      count: count ?? 0,
      note: "Live shop-scoped count.",
    };
  } catch {
    return {
      available: false,
      count: null,
      note: `${tableName} module pending (${scheduledLabel}).`,
    };
  }
}

export async function getOwnShopProfile(
  context: AuthenticatedContext,
  deps?: ShopServiceDeps,
): Promise<ShopProfileView> {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const { supabase } = await resolveClients(deps);

  const { data: shop, error } = await supabase
    .from("shops")
    .select("*")
    .eq("id", scoped.shopId)
    .is("deleted_at", null)
    .single();

  if (error || !shop) {
    throw new AppError("NOT_FOUND", "Authorized shop profile could not be loaded.", 404);
  }

  return {
    shop,
    logoUrl: resolveShopAssetPublicUrl(shop.logo_path),
    bannerUrl: resolveShopAssetPublicUrl(shop.banner_path),
    memberRole: scoped.shopMemberRole,
    completion: computeShopProfileCompletion(shop),
  };
}

export async function getShopDashboardSummary(
  context: AuthenticatedContext,
  deps?: ShopServiceDeps,
): Promise<ShopDashboardSummary> {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const { admin } = await resolveClients(deps);
  const profileView = await getOwnShopProfile(context, deps);

  const [membersRes, notifRes, inventoryMod, enquiryMod] = await Promise.all([
    admin
      .from("shop_members")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", scoped.shopId)
      .eq("is_active", true),
    admin
      .from("notifications")
      .select(
        "id, user_id, target_role, event_type, title, body, entity_type, entity_id, destination_url, metadata, delivery_channel, email_sent, delivery_note, read_at, created_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(5),
    probeShopScopedModuleCount(admin, "shop_components", scoped.shopId, "Phase 15 Inventory"),
    probeShopScopedModuleCount(admin, "enquiries", scoped.shopId, "Phase 16–17 Enquiries"),
  ]);

  return {
    shop: profileView.shop,
    logoUrl: profileView.logoUrl,
    memberRole: scoped.shopMemberRole,
    completion: profileView.completion,
    memberCount: membersRes.count ?? 1,
    optionalModules: {
      inventory: inventoryMod,
      enquiries: enquiryMod,
    },
    recentNotifications: notifRes.data ?? [],
  };
}

export async function updateOwnShopProfile(
  context: AuthenticatedContext,
  input: ShopProfileUpdateInput,
  deps?: ShopServiceDeps,
): Promise<ShopProfileView> {
  const scoped = assertShopPermission(context, "SHOP_PROFILE_EDIT");
  const { supabase, admin } = await resolveClients(deps);

  const { data: beforeShop } = await supabase
    .from("shops")
    .select("name, whatsapp_number, city, fulfillment_modes")
    .eq("id", scoped.shopId)
    .is("deleted_at", null)
    .single();

  if (!beforeShop) {
    throw new AppError("NOT_FOUND", "Shop record not found.", 404);
  }

  const { error: updateError } = await supabase
    .from("shops")
    .update({
      name: input.name,
      legal_business_name: input.legalBusinessName ?? null,
      description: input.description ?? null,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      whatsapp_number: input.whatsappNumber,
      address_line1: input.addressLine1,
      city: input.city,
      state: input.state,
      pincode: input.pincode,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      service_areas: input.serviceAreas,
      fulfillment_modes: input.fulfillmentModes,
      business_hours: input.businessHours,
      whatsapp_greeting: input.whatsappGreeting ?? null,
    })
    .eq("id", scoped.shopId);

  if (updateError) {
    if (updateError.code === "23505") {
      throw new AppError(
        "CONFLICT",
        "Another shop registration is already using that WhatsApp number.",
        409,
      );
    }
    throw new AppError("BAD_REQUEST", "Unable to save shop profile updates.", 400);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_PROFILE_UPDATED",
    entity_type: "shops",
    entity_id: scoped.shopId,
    before_state: beforeShop,
    after_state: {
      name: input.name,
      whatsapp_number: input.whatsappNumber,
      city: input.city,
      fulfillment_modes: input.fulfillmentModes,
    },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.SHOPS);
  return getOwnShopProfile(context, deps);
}

export async function toggleShopOperationalStatus(
  context: AuthenticatedContext,
  isActive: boolean,
  deps?: ShopServiceDeps,
): Promise<ShopProfileView> {
  const scoped = assertShopPermission(context, "SHOP_STATUS_TOGGLE");
  const { admin } = await resolveClients(deps);

  const { data: currentShop, error: fetchErr } = await admin
    .from("shops")
    .select("id, approval_status, is_active")
    .eq("id", scoped.shopId)
    .is("deleted_at", null)
    .single();

  if (fetchErr || !currentShop) {
    throw new AppError("NOT_FOUND", "Shop record not found.", 404);
  }

  if (currentShop.approval_status !== "APPROVED") {
    throw new AppError(
      "SHOP_NOT_APPROVED",
      "Only approved shops can switch public storefront visibility.",
      403,
    );
  }

  const { error: updateError } = await admin
    .from("shops")
    .update({ is_active: isActive })
    .eq("id", scoped.shopId);

  if (updateError) {
    throw new AppError("INTERNAL_ERROR", "Unable to update shop operational status.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: isActive ? "SHOP_VISIBILITY_ACTIVATED" : "SHOP_VISIBILITY_PAUSED",
    entity_type: "shops",
    entity_id: scoped.shopId,
    before_state: { is_active: currentShop.is_active },
    after_state: { is_active: isActive },
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.SHOPS);
  return getOwnShopProfile(context, deps);
}

export async function listShopMembers(
  context: AuthenticatedContext,
  deps?: ShopServiceDeps,
): Promise<ShopMemberView[]> {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const { admin } = await resolveClients(deps);

  const [shopRes, membersRes] = await Promise.all([
    admin.from("shops").select("owner_user_id").eq("id", scoped.shopId).single(),
    admin
      .from("shop_members")
      .select("*")
      .eq("shop_id", scoped.shopId)
      .order("created_at", { ascending: true }),
  ]);

  if (membersRes.error) {
    throw new AppError("INTERNAL_ERROR", "Unable to fetch shop members.", 500);
  }

  const memberRows = membersRes.data ?? [];
  const userIds = Array.from(new Set(memberRows.map((m) => m.user_id)));
  const profileMap = new Map<string, Pick<ProfileRow, "id" | "full_name" | "email" | "phone">>();

  if (userIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, full_name, email, phone")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      profileMap.set(p.id, p);
    }
  }

  const primaryOwnerId = shopRes.data?.owner_user_id ?? null;

  return memberRows.map((m) => {
    const p = profileMap.get(m.user_id);
    return {
      id: m.id,
      shopId: m.shop_id,
      userId: m.user_id,
      memberRole: m.member_role,
      isActive: m.is_active,
      isPrimaryOwner: m.user_id === primaryOwnerId,
      fullName: p?.full_name ?? "Team Member",
      email: p?.email ?? "Unknown",
      phone: p?.phone ?? null,
      createdAt: m.created_at,
    };
  });
}

export async function addShopMemberByEmail(
  context: AuthenticatedContext,
  input: ShopMemberAddInput,
  deps?: ShopServiceDeps,
): Promise<ShopMemberView[]> {
  const scoped = assertShopPermission(context, "SHOP_MEMBERS_MANAGE");
  const { admin } = await resolveClients(deps);

  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, role, account_status, email")
    .eq("email", input.email)
    .maybeSingle();

  if (!targetProfile) {
    throw new AppError(
      "NOT_FOUND",
      "No BuildMyRig account exists for that email yet. Ask them to register first.",
      404,
    );
  }

  if (targetProfile.role === "SUPER_ADMIN") {
    throw new AppError(
      "FORBIDDEN",
      "Super Admin accounts cannot be added as shop staff members.",
      403,
    );
  }

  if (targetProfile.account_status !== "ACTIVE") {
    throw new AppError("CONFLICT", "Target user account is not active.", 409);
  }

  const { data: existingOtherMembership } = await admin
    .from("shop_members")
    .select("shop_id")
    .eq("user_id", targetProfile.id)
    .neq("shop_id", scoped.shopId)
    .maybeSingle();

  if (existingOtherMembership) {
    throw new AppError(
      "CONFLICT",
      "This account is already linked to another shop on BuildMyRig.",
      409,
    );
  }

  if (targetProfile.role !== "SHOP_OWNER") {
    await admin.from("profiles").update({ role: "SHOP_OWNER" }).eq("id", targetProfile.id);
  }

  const { error: upsertErr } = await admin.from("shop_members").upsert({
    shop_id: scoped.shopId,
    user_id: targetProfile.id,
    member_role: input.memberRole,
    is_active: true,
    invited_by_user_id: context.userId,
  });

  if (upsertErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to add shop member.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_MEMBER_ADDED",
    entity_type: "shop_members",
    entity_id: scoped.shopId,
    after_state: { targetUserId: targetProfile.id, memberRole: input.memberRole },
  });

  return listShopMembers(context, deps);
}

export async function updateShopMember(
  context: AuthenticatedContext,
  memberId: string,
  input: ShopMemberUpdateInput,
  deps?: ShopServiceDeps,
): Promise<ShopMemberView[]> {
  const scoped = assertShopPermission(context, "SHOP_MEMBERS_MANAGE");
  const { admin } = await resolveClients(deps);

  const [shopRes, memberRes] = await Promise.all([
    admin.from("shops").select("owner_user_id").eq("id", scoped.shopId).single(),
    admin
      .from("shop_members")
      .select("id, user_id, member_role, is_active")
      .eq("id", memberId)
      .eq("shop_id", scoped.shopId)
      .maybeSingle(),
  ]);

  // 404 masking prevents enumerating member UUIDs belonging to other shops
  if (!memberRes.data) {
    throw new AppError("NOT_FOUND", "Shop member record not found.", 404);
  }

  if (memberRes.data.user_id === shopRes.data?.owner_user_id) {
    throw new AppError("CONFLICT", "Primary shop owner role cannot be downgraded here.", 409);
  }

  const { error } = await admin
    .from("shop_members")
    .update({
      ...(input.memberRole ? { member_role: input.memberRole } : {}),
      ...(input.isActive !== undefined ? { is_active: input.isActive } : {}),
    })
    .eq("id", memberId)
    .eq("shop_id", scoped.shopId);

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to update shop member.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_MEMBER_UPDATED",
    entity_type: "shop_members",
    entity_id: memberId,
    before_state: {
      member_role: memberRes.data.member_role,
      is_active: memberRes.data.is_active,
    },
    after_state: input as Record<string, unknown>,
  });

  return listShopMembers(context, deps);
}

export async function removeShopMember(
  context: AuthenticatedContext,
  memberId: string,
  deps?: ShopServiceDeps,
): Promise<ShopMemberView[]> {
  const scoped = assertShopPermission(context, "SHOP_MEMBERS_MANAGE");
  const { admin } = await resolveClients(deps);

  const [shopRes, memberRes] = await Promise.all([
    admin.from("shops").select("owner_user_id").eq("id", scoped.shopId).single(),
    admin
      .from("shop_members")
      .select("id, user_id")
      .eq("id", memberId)
      .eq("shop_id", scoped.shopId)
      .maybeSingle(),
  ]);

  if (!memberRes.data) {
    throw new AppError("NOT_FOUND", "Shop member record not found.", 404);
  }

  if (memberRes.data.user_id === shopRes.data?.owner_user_id) {
    throw new AppError("CONFLICT", "Primary shop owner cannot be removed from the shop.", 409);
  }

  await admin
    .from("shop_members")
    .update({ is_active: false })
    .eq("id", memberId)
    .eq("shop_id", scoped.shopId);

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_MEMBER_DEACTIVATED",
    entity_type: "shop_members",
    entity_id: memberId,
  });

  return listShopMembers(context, deps);
}
