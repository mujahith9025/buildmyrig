import "server-only";

import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { invalidatePublicCacheByTag, PUBLIC_CACHE_TAGS } from "@/lib/cache/public-cache";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  CreateInvitationInput,
  ShopLifecycleActionInput,
  UserRoleMutationInput,
  UserStatusMutationInput,
} from "@/lib/validation/admin";
import {
  computeEffectiveFollowUpStatus,
  shopReportFilterSchema,
  type ShopReportFilterInput,
} from "@/lib/validation/follow-up";
import { hashInviteToken } from "@/services/auth.service";
import {
  dispatchNotification,
  listRecentAdminNotifications,
} from "@/services/notification.service";
import { resolveReportDateWindow, type ReportDateWindow } from "@/services/shop-reports.service";
import type {
  AccountStatus,
  AppRole,
  AuditLogRow,
  CompatibilityStatus,
  Database,
  EnquiryFollowUpRow,
  EnquiryRow,
  EnquiryStatus,
  NotificationRow,
  ProfileRow,
  ShopApprovalStatus,
  ShopInvitationRow,
  ShopRow,
} from "@/types/database.types";

export interface AdminServiceDeps {
  adminClient?: SupabaseClient<Database>;
  siteUrl?: string;
}

export interface AdminDashboardOverview {
  counts: {
    totalCustomers: number;
    totalShops: number;
    approvedShops: number;
    pendingShops: number;
    rejectedShops: number;
    suspendedShops: number;
    pendingInvitations: number;
  };
  optionalModules: {
    components: { available: boolean; count: number | null; note: string };
    enquiries: { available: boolean; count: number | null; note: string };
  };
  recentAuditLogs: AuditLogRow[];
  recentNotifications: NotificationRow[];
  emailProviderConfigured: boolean;
}

export interface ShopWithOwnerSummary extends ShopRow {
  ownerProfile: Pick<ProfileRow, "id" | "full_name" | "email" | "phone" | "account_status"> | null;
}

export interface ShopDetailView {
  shop: ShopRow;
  owner: ProfileRow | null;
  history: AuditLogRow[];
}

export interface AdminUserListItem extends ProfileRow {
  linkedShop: Pick<ShopRow, "id" | "name" | "slug" | "approval_status"> | null;
}

function getAdmin(deps?: AdminServiceDeps): SupabaseClient<Database> {
  return deps?.adminClient ?? getSupabaseAdminClient();
}

async function probeOptionalTableCount(
  admin: SupabaseClient<Database>,
  tableName: "components" | "enquiries",
  scheduledLabel: string,
): Promise<{ available: boolean; count: number | null; note: string }> {
  try {
    // Untyped probe only for optional later-phase tables (components / enquiries)
    const untyped = admin as unknown as {
      from: (table: string) => {
        select: (
          cols: string,
          opts: { count: "exact"; head: true },
        ) => Promise<{
          count: number | null;
          error: { code?: string; message?: string } | null;
        }>;
      };
    };

    const { count, error } = await untyped
      .from(tableName)
      .select("id", { count: "exact", head: true });
    if (error) {
      return {
        available: false,
        count: null,
        note: `${tableName} table unavailable (${scheduledLabel}).`,
      };
    }
    return {
      available: true,
      count: count ?? 0,
      note: "Live PostgreSQL count.",
    };
  } catch {
    return {
      available: false,
      count: null,
      note: `${tableName} module pending (${scheduledLabel}).`,
    };
  }
}

export async function getAdminDashboardOverview(
  deps?: AdminServiceDeps,
): Promise<AdminDashboardOverview> {
  const admin = getAdmin(deps);

  const [
    customersRes,
    totalShopsRes,
    approvedRes,
    pendingRes,
    rejectedRes,
    suspendedRes,
    invitationsRes,
    auditRes,
    notifications,
    componentsModule,
    enquiriesModule,
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "CUSTOMER"),
    admin.from("shops").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin
      .from("shops")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "APPROVED")
      .is("deleted_at", null),
    admin
      .from("shops")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "PENDING_APPROVAL")
      .is("deleted_at", null),
    admin
      .from("shops")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "REJECTED")
      .is("deleted_at", null),
    admin
      .from("shops")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "SUSPENDED")
      .is("deleted_at", null),
    admin
      .from("shop_invitations")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING"),
    admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(8),
    listRecentAdminNotifications(admin, 8),
    probeOptionalTableCount(admin, "components", "Phase 14 Catalogue"),
    probeOptionalTableCount(admin, "enquiries", "Phase 16 Enquiries"),
  ]);

  if (customersRes.error || totalShopsRes.error) {
    throw new AppError("INTERNAL_ERROR", "Unable to query platform statistics.", 500);
  }

  return {
    counts: {
      totalCustomers: customersRes.count ?? 0,
      totalShops: totalShopsRes.count ?? 0,
      approvedShops: approvedRes.count ?? 0,
      pendingShops: pendingRes.count ?? 0,
      rejectedShops: rejectedRes.count ?? 0,
      suspendedShops: suspendedRes.count ?? 0,
      pendingInvitations: invitationsRes.count ?? 0,
    },
    optionalModules: {
      components: componentsModule,
      enquiries: enquiriesModule,
    },
    recentAuditLogs: auditRes.data ?? [],
    recentNotifications: notifications,
    emailProviderConfigured: Boolean(
      process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim(),
    ),
  };
}

export async function listShopInvitations(deps?: AdminServiceDeps): Promise<ShopInvitationRow[]> {
  const admin = getAdmin(deps);
  const { data, error } = await admin
    .from("shop_invitations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to retrieve shop invitations.", 500);
  }

  const now = Date.now();
  return (data ?? []).map((inv) =>
    inv.status === "PENDING" && new Date(inv.expires_at).getTime() <= now
      ? { ...inv, status: "EXPIRED" as const }
      : inv,
  );
}

export async function createShopInvitation(
  actor: AuthenticatedContext,
  input: CreateInvitationInput,
  deps?: AdminServiceDeps,
) {
  const admin = getAdmin(deps);
  const siteUrl = deps?.siteUrl ?? getPublicEnv().NEXT_PUBLIC_SITE_URL;

  if (input.shopId) {
    const { data: shopExists } = await admin
      .from("shops")
      .select("id, name")
      .eq("id", input.shopId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!shopExists) {
      throw new AppError("NOT_FOUND", "Referenced shop does not exist.", 404);
    }
  }

  const { data: existingPending } = await admin
    .from("shop_invitations")
    .select("id, expires_at")
    .eq("target_email", input.targetEmail)
    .eq("status", "PENDING")
    .maybeSingle();

  if (existingPending && new Date(existingPending.expires_at).getTime() > Date.now()) {
    throw new AppError(
      "CONFLICT",
      "An active pending invitation already exists for this email address.",
      409,
    );
  }

  const rawToken = randomBytes(24).toString("base64url");
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000).toISOString();

  const { data: invitation, error } = await admin
    .from("shop_invitations")
    .insert({
      invitation_type: "NEW_SHOP",
      shop_id: input.shopId ?? null,
      target_email: input.targetEmail,
      intended_shop_name: input.intendedShopName ?? null,
      member_role: "OWNER",
      token_hash: tokenHash,
      status: "PENDING",
      invited_by_user_id: actor.userId,
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (error || !invitation) {
    throw new AppError("INTERNAL_ERROR", "Unable to create shop invitation.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "SHOP_INVITED",
    entity_type: "shop_invitations",
    entity_id: invitation.id,
    after_state: {
      target_email: invitation.target_email,
      shop_id: invitation.shop_id,
      expires_at: invitation.expires_at,
    },
  });

  const delivery = await dispatchNotification(admin, {
    targetRole: "SUPER_ADMIN",
    eventType: "INVITATION_CREATED",
    title: "Shop Owner Invitation Generated",
    body: `Invitation generated for ${input.targetEmail} (${input.intendedShopName ?? "New Shop"}).`,
    entityType: "shop_invitations",
    entityId: invitation.id,
  });

  const invitationUrl = `${siteUrl}/shop/apply?invite=${rawToken}`;

  return {
    invitation,
    invitationUrl,
    emailSent: delivery.emailSent,
    deliveryNote: delivery.deliveryNote,
  };
}

export async function revokeShopInvitation(
  actor: AuthenticatedContext,
  invitationId: string,
  deps?: AdminServiceDeps,
): Promise<void> {
  const admin = getAdmin(deps);
  const { data: existing } = await admin
    .from("shop_invitations")
    .select("id, status, target_email")
    .eq("id", invitationId)
    .single();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Invitation record not found.", 404);
  }

  if (existing.status !== "PENDING") {
    throw new AppError("CONFLICT", "Only pending invitations can be revoked.", 409);
  }

  await admin.from("shop_invitations").update({ status: "REVOKED" }).eq("id", invitationId);

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "SHOP_INVITATION_REVOKED",
    entity_type: "shop_invitations",
    entity_id: invitationId,
    before_state: { status: existing.status },
    after_state: { status: "REVOKED" },
  });
}

export async function listShopsForAdmin(
  filter: { status?: ShopApprovalStatus | "ALL"; q?: string },
  deps?: AdminServiceDeps,
): Promise<ShopWithOwnerSummary[]> {
  const admin = getAdmin(deps);
  let query = admin
    .from("shops")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (filter.status && filter.status !== "ALL") {
    query = query.eq("approval_status", filter.status);
  }

  const { data: shops, error } = await query;
  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to list shops.", 500);
  }

  const shopRows = shops ?? [];
  const ownerIds = Array.from(new Set(shopRows.map((s) => s.owner_user_id)));

  const ownerMap = new Map<
    string,
    Pick<ProfileRow, "id" | "full_name" | "email" | "phone" | "account_status">
  >();

  if (ownerIds.length > 0) {
    const { data: owners } = await admin
      .from("profiles")
      .select("id, full_name, email, phone, account_status")
      .in("id", ownerIds);

    for (const owner of owners ?? []) {
      ownerMap.set(owner.id, owner);
    }
  }

  const normalizedQ = filter.q?.trim().toLowerCase();
  const combined: ShopWithOwnerSummary[] = shopRows.map((shop) => ({
    ...shop,
    ownerProfile: ownerMap.get(shop.owner_user_id) ?? null,
  }));

  if (!normalizedQ) {
    return combined;
  }

  return combined.filter((shop) => {
    const haystack = [
      shop.name,
      shop.city,
      shop.contact_email,
      shop.gst_or_reg_no ?? "",
      shop.ownerProfile?.full_name ?? "",
      shop.ownerProfile?.email ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQ);
  });
}

export async function getShopDetailForAdmin(
  shopId: string,
  deps?: AdminServiceDeps,
): Promise<ShopDetailView> {
  const admin = getAdmin(deps);

  const { data: shop, error } = await admin
    .from("shops")
    .select("*")
    .eq("id", shopId)
    .is("deleted_at", null)
    .single();

  if (error || !shop) {
    throw new AppError("NOT_FOUND", "Shop application record not found.", 404);
  }

  const [ownerRes, historyRes] = await Promise.all([
    admin.from("profiles").select("*").eq("id", shop.owner_user_id).maybeSingle(),
    admin
      .from("audit_logs")
      .select("*")
      .eq("entity_type", "shops")
      .eq("entity_id", shop.id)
      .order("created_at", { ascending: false }),
  ]);

  return {
    shop,
    owner: ownerRes.data ?? null,
    history: historyRes.data ?? [],
  };
}

export async function reviewShopApplication(
  actor: AuthenticatedContext,
  shopId: string,
  input: ShopLifecycleActionInput,
  deps?: AdminServiceDeps,
): Promise<{ shop: ShopRow; deliveryNote: string }> {
  const admin = getAdmin(deps);
  const nowIso = new Date().toISOString();

  const { data: existing, error: fetchError } = await admin
    .from("shops")
    .select("*")
    .eq("id", shopId)
    .is("deleted_at", null)
    .single();

  if (fetchError || !existing) {
    throw new AppError("NOT_FOUND", "Shop record not found.", 404);
  }

  const { data: owner } = await admin
    .from("profiles")
    .select("id, account_status, full_name, email")
    .eq("id", existing.owner_user_id)
    .maybeSingle();

  if (!owner) {
    throw new AppError("BAD_REQUEST", "Associated shop owner account is missing.", 400);
  }

  const beforeState = {
    approval_status: existing.approval_status,
    is_active: existing.is_active,
    rejection_reason: existing.rejection_reason,
    suspension_reason: existing.suspension_reason,
  };

  let auditAction = "";
  let eventType = "";
  let notifTitle = "";
  let notifBody = "";
  let updatePatch: Partial<ShopRow> = {};

  if (input.action === "APPROVE") {
    if (owner.account_status === "SUSPENDED" || owner.account_status === "DEACTIVATED") {
      throw new AppError(
        "VALIDATION_ERROR",
        "Cannot approve shop while its owner account is suspended or deactivated.",
        400,
      );
    }

    const missingFields = [
      existing.name,
      existing.contact_email,
      existing.contact_phone,
      existing.whatsapp_number,
      existing.address_line1,
      existing.city,
      existing.pincode,
    ].some((field) => !field || field.trim().length === 0);

    if (missingFields) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Required shop verification fields (name, contact, WhatsApp, or address) are incomplete.",
        400,
      );
    }

    updatePatch = {
      approval_status: "APPROVED",
      is_active: true,
      rejection_reason: null,
      info_request_note: null,
      suspension_reason: null,
      reviewed_by_admin_id: actor.userId,
      reviewed_at: nowIso,
    };
    auditAction = "SHOP_APPROVED";
    eventType = "SHOP_APPROVED";
    notifTitle = `Shop Approved: ${existing.name}`;
    notifBody = "Your shop application was approved. Operational dashboard access is now unlocked.";

    await admin
      .from("profiles")
      .update({ role: "SHOP_OWNER", account_status: "ACTIVE" })
      .eq("id", owner.id);

    const { data: existingMember } = await admin
      .from("shop_members")
      .select("id")
      .eq("shop_id", existing.id)
      .eq("user_id", owner.id)
      .maybeSingle();

    if (existingMember) {
      await admin
        .from("shop_members")
        .update({ member_role: "OWNER", is_active: true })
        .eq("id", existingMember.id);
    } else {
      await admin.from("shop_members").insert({
        shop_id: existing.id,
        user_id: owner.id,
        member_role: "OWNER",
        is_active: true,
        invited_by_user_id: actor.userId,
      });
    }
  } else if (input.action === "REJECT") {
    updatePatch = {
      approval_status: "REJECTED",
      is_active: false,
      rejection_reason: input.reason ?? "Application rejected by administrator.",
      reviewed_by_admin_id: actor.userId,
      reviewed_at: nowIso,
    };
    auditAction = "SHOP_REJECTED";
    eventType = "SHOP_REJECTED";
    notifTitle = `Shop Application Rejected: ${existing.name}`;
    notifBody = `Reason: ${updatePatch.rejection_reason}`;

    await admin.from("shop_members").update({ is_active: false }).eq("shop_id", existing.id);
  } else if (input.action === "REQUEST_INFO") {
    updatePatch = {
      approval_status: "PENDING_APPROVAL",
      is_active: false,
      info_request_note: input.reason ?? "",
      info_requested_at: nowIso,
      reviewed_by_admin_id: actor.userId,
      reviewed_at: nowIso,
    };
    auditAction = "SHOP_INFO_REQUESTED";
    eventType = "SHOP_INFO_REQUESTED";
    notifTitle = `Additional Details Requested: ${existing.name}`;
    notifBody = `Admin request: ${updatePatch.info_request_note}`;
  } else if (input.action === "SUSPEND") {
    updatePatch = {
      approval_status: "SUSPENDED",
      is_active: false,
      suspension_reason: input.reason ?? "Suspended by administrator.",
      suspended_at: nowIso,
      suspended_by_admin_id: actor.userId,
      reviewed_by_admin_id: actor.userId,
      reviewed_at: nowIso,
    };
    auditAction = "SHOP_SUSPENDED";
    eventType = "SHOP_SUSPENDED";
    notifTitle = `Shop Suspended: ${existing.name}`;
    notifBody = `Operational access disabled. Reason: ${updatePatch.suspension_reason}`;

    await admin.from("shop_members").update({ is_active: false }).eq("shop_id", existing.id);
  } else {
    // REACTIVATE
    if (existing.approval_status !== "SUSPENDED") {
      throw new AppError("CONFLICT", "Only suspended shops can be reactivated.", 409);
    }

    updatePatch = {
      approval_status: "APPROVED",
      is_active: true,
      suspension_reason: null,
      reactivated_at: nowIso,
      reactivated_by_admin_id: actor.userId,
      reviewed_by_admin_id: actor.userId,
      reviewed_at: nowIso,
    };
    auditAction = "SHOP_REACTIVATED";
    eventType = "SHOP_REACTIVATED";
    notifTitle = `Shop Reactivated: ${existing.name}`;
    notifBody = input.reason
      ? `Your shop access has been restored. Note: ${input.reason}`
      : "Your shop access has been restored by platform administration.";

    await admin
      .from("shop_members")
      .update({ is_active: true })
      .eq("shop_id", existing.id)
      .eq("user_id", owner.id);
  }

  const { data: updatedShop, error: updateError } = await admin
    .from("shops")
    .update(updatePatch)
    .eq("id", existing.id)
    .select("*")
    .single();

  if (updateError || !updatedShop) {
    throw new AppError("INTERNAL_ERROR", "Failed to apply shop status update.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: auditAction,
    entity_type: "shops",
    entity_id: existing.id,
    before_state: beforeState,
    after_state: {
      approval_status: updatedShop.approval_status,
      is_active: updatedShop.is_active,
      reason: input.reason ?? null,
    },
  });

  const delivery = await dispatchNotification(admin, {
    userId: owner.id,
    eventType,
    title: notifTitle,
    body: notifBody,
    entityType: "shops",
    entityId: existing.id,
  });

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.SHOPS);
  return {
    shop: updatedShop,
    deliveryNote: delivery.deliveryNote,
  };
}

export async function listUsersForAdmin(
  filter: { role?: AppRole | "ALL"; status?: AccountStatus | "ALL"; q?: string },
  deps?: AdminServiceDeps,
): Promise<AdminUserListItem[]> {
  const admin = getAdmin(deps);
  let query = admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (filter.role && filter.role !== "ALL") {
    query = query.eq("role", filter.role);
  }
  if (filter.status && filter.status !== "ALL") {
    query = query.eq("account_status", filter.status);
  }

  const { data: users, error } = await query;
  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to list platform users.", 500);
  }

  const userRows = users ?? [];
  const ownerIds = userRows.filter((u) => u.role === "SHOP_OWNER").map((u) => u.id);
  const shopMap = new Map<string, Pick<ShopRow, "id" | "name" | "slug" | "approval_status">>();

  if (ownerIds.length > 0) {
    const { data: shops } = await admin
      .from("shops")
      .select("id, owner_user_id, name, slug, approval_status")
      .in("owner_user_id", ownerIds)
      .is("deleted_at", null);

    for (const s of shops ?? []) {
      shopMap.set(s.owner_user_id, {
        id: s.id,
        name: s.name,
        slug: s.slug,
        approval_status: s.approval_status,
      });
    }
  }

  const normalizedQ = filter.q?.trim().toLowerCase();
  const mapped: AdminUserListItem[] = userRows.map((user) => ({
    ...user,
    linkedShop: shopMap.get(user.id) ?? null,
  }));

  if (!normalizedQ) {
    return mapped;
  }

  return mapped.filter((u) =>
    [u.full_name, u.email, u.phone ?? "", u.id].join(" ").toLowerCase().includes(normalizedQ),
  );
}

async function assertNotLastActiveAdmin(
  admin: SupabaseClient<Database>,
  targetUserId: string,
): Promise<void> {
  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "SUPER_ADMIN")
    .eq("account_status", "ACTIVE")
    .neq("id", targetUserId);

  if ((count ?? 0) === 0) {
    throw new AppError(
      "CONFLICT",
      "Operation blocked: at least one active Super Admin account must remain.",
      409,
    );
  }
}

export async function updateUserAccountStatus(
  actor: AuthenticatedContext,
  targetUserId: string,
  input: UserStatusMutationInput,
  deps?: AdminServiceDeps,
): Promise<ProfileRow> {
  if (actor.userId === targetUserId) {
    throw new AppError("CONFLICT", "Administrators cannot suspend their own account.", 409);
  }

  const admin = getAdmin(deps);
  const { data: existing, error: findError } = await admin
    .from("profiles")
    .select("*")
    .eq("id", targetUserId)
    .single();

  if (findError || !existing) {
    throw new AppError("NOT_FOUND", "User account not found.", 404);
  }

  const nextStatus: AccountStatus = input.action === "SUSPEND" ? "SUSPENDED" : "ACTIVE";
  if (input.action === "SUSPEND" && existing.role === "SUPER_ADMIN") {
    await assertNotLastActiveAdmin(admin, targetUserId);
  }

  const { data: updated, error: updateError } = await admin
    .from("profiles")
    .update({ account_status: nextStatus })
    .eq("id", targetUserId)
    .select("*")
    .single();

  if (updateError || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to update user status.", 500);
  }

  if (input.action === "SUSPEND") {
    try {
      await admin.auth.admin.signOut(targetUserId, "global");
    } catch {
      // Session revocation is best-effort if user has no active token
    }
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: input.action === "SUSPEND" ? "USER_SUSPENDED" : "USER_REACTIVATED",
    entity_type: "profiles",
    entity_id: targetUserId,
    before_state: { account_status: existing.account_status },
    after_state: { account_status: nextStatus, reason: input.reason },
  });

  await dispatchNotification(admin, {
    userId: targetUserId,
    eventType: input.action === "SUSPEND" ? "USER_SUSPENDED" : "USER_REACTIVATED",
    title: input.action === "SUSPEND" ? "Account Suspended" : "Account Reactivated",
    body: `Status updated by administrator. Note: ${input.reason}`,
    entityType: "profiles",
    entityId: targetUserId,
  });

  return updated;
}

export async function updateUserRole(
  actor: AuthenticatedContext,
  targetUserId: string,
  input: UserRoleMutationInput,
  deps?: AdminServiceDeps,
): Promise<ProfileRow> {
  if (actor.userId === targetUserId && input.role !== "SUPER_ADMIN") {
    throw new AppError("CONFLICT", "Administrators cannot demote their own Super Admin role.", 409);
  }

  const admin = getAdmin(deps);
  const { data: existing, error: findError } = await admin
    .from("profiles")
    .select("*")
    .eq("id", targetUserId)
    .single();

  if (findError || !existing) {
    throw new AppError("NOT_FOUND", "User account not found.", 404);
  }

  if (existing.role === "SUPER_ADMIN" && input.role !== "SUPER_ADMIN") {
    await assertNotLastActiveAdmin(admin, targetUserId);
  }

  const { data: updated, error: updateError } = await admin
    .from("profiles")
    .update({ role: input.role })
    .eq("id", targetUserId)
    .select("*")
    .single();

  if (updateError || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to update user role.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: actor.userId,
    actor_role: actor.role,
    action: "USER_ROLE_CHANGED",
    entity_type: "profiles",
    entity_id: targetUserId,
    before_state: { role: existing.role },
    after_state: { role: input.role, reason: input.reason },
  });

  return updated;
}

export async function listAuditLogsForAdmin(
  filter: { action?: string; entityType?: string },
  deps?: AdminServiceDeps,
): Promise<AuditLogRow[]> {
  const admin = getAdmin(deps);
  let query = admin
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (filter.entityType && filter.entityType !== "ALL") {
    query = query.eq("entity_type", filter.entityType);
  }
  if (filter.action && filter.action.trim().length > 0) {
    query = query.ilike("action", `%${filter.action.trim()}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to load audit logs.", 500);
  }

  return data ?? [];
}

export interface AdminPlatformEnquiryAnalyticsDto {
  window: ReportDateWindow;
  platformTotals: {
    totalEnquiries: number;
    confirmedOrCompletedCount: number;
    completedCount: number;
    cancelledCount: number;
    conversionRatePct: number | null;
    totalPendingFollowUps: number;
    totalOverdueFollowUps: number;
    totalCompletedFollowUps: number;
    activeShopsWithEnquiries: number;
  };
  statusDistribution: Array<{ status: EnquiryStatus; count: number }>;
  shopPerformance: Array<{
    shopId: string;
    shopName: string;
    city: string;
    approvalStatus: ShopApprovalStatus;
    totalEnquiries: number;
    confirmedOrCompletedCount: number;
    cancelledCount: number;
    pendingFollowUps: number;
    overdueFollowUps: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    totalEnquiries: number;
    confirmedOrCompletedCount: number;
    cancelledCount: number;
  }>;
  recentEnquiries: Array<{
    id: string;
    enquiryNo: string;
    shopId: string;
    shopName: string;
    buildName: string;
    status: EnquiryStatus;
    compatibilityStatus: CompatibilityStatus;
    createdAt: string;
    updatedAt: string;
  }>;
}

const ADMIN_ALL_ENQUIRY_STATUSES: readonly EnquiryStatus[] = [
  "NEW",
  "WHATSAPP_INITIATED",
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
];

/**
 * Authorized platform-wide enquiry analytics & follow-up activity for Super Admin only.
 */
export async function getAdminPlatformEnquiryAnalytics(
  actor: AuthenticatedContext,
  rawFilter?: Partial<ShopReportFilterInput>,
  deps?: AdminServiceDeps & { now?: Date },
): Promise<AdminPlatformEnquiryAnalyticsDto> {
  assertRoleAccess(actor, ["SUPER_ADMIN"]);
  const filter = shopReportFilterSchema.parse(rawFilter ?? {});
  const now = deps?.now ?? new Date();
  const window = resolveReportDateWindow(filter.range, filter.fromDate, filter.toDate, now);

  if (!deps?.adminClient && !isSupabaseConfigured()) {
    return {
      window,
      platformTotals: {
        totalEnquiries: 0,
        confirmedOrCompletedCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        conversionRatePct: null,
        totalPendingFollowUps: 0,
        totalOverdueFollowUps: 0,
        totalCompletedFollowUps: 0,
        activeShopsWithEnquiries: 0,
      },
      statusDistribution: ADMIN_ALL_ENQUIRY_STATUSES.map((status) => ({ status, count: 0 })),
      shopPerformance: [],
      monthlyTrends: [],
      recentEnquiries: [],
    };
  }

  const admin = getAdmin(deps);
  const [{ data: shopRows }, { data: enquiryRows }, { data: followUpRows }] = await Promise.all([
    admin
      .from("shops")
      .select("id, name, city, approval_status")
      .is("deleted_at", null)
      .order("name", { ascending: true }),
    admin
      .from("enquiries")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    admin.from("enquiry_follow_ups").select("*"),
  ]);

  const fromMs = window.fromIso ? Date.parse(window.fromIso) : null;
  const toMs = window.toIso ? Date.parse(window.toIso) : null;

  const filteredEnquiries = ((enquiryRows ?? []) as EnquiryRow[]).filter((e) => {
    if (filter.status !== "ALL" && e.status !== filter.status) return false;
    const createdMs = Date.parse(e.created_at);
    if (fromMs !== null && Number.isFinite(createdMs) && createdMs < fromMs) return false;
    if (toMs !== null && Number.isFinite(createdMs) && createdMs > toMs) return false;
    return true;
  });

  const shops = (shopRows ?? []) as Array<
    Pick<ShopRow, "id" | "name" | "city" | "approval_status">
  >;
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  const statusCounts = new Map<EnquiryStatus, number>(
    ADMIN_ALL_ENQUIRY_STATUSES.map((s) => [s, 0]),
  );
  const shopPerfMap = new Map<
    string,
    AdminPlatformEnquiryAnalyticsDto["shopPerformance"][number]
  >();

  for (const s of shops) {
    shopPerfMap.set(s.id, {
      shopId: s.id,
      shopName: s.name,
      city: s.city,
      approvalStatus: s.approval_status,
      totalEnquiries: 0,
      confirmedOrCompletedCount: 0,
      cancelledCount: 0,
      pendingFollowUps: 0,
      overdueFollowUps: 0,
    });
  }

  const monthlyMap = new Map<
    string,
    {
      month: string;
      totalEnquiries: number;
      confirmedOrCompletedCount: number;
      cancelledCount: number;
    }
  >();

  let confirmedOrCompletedCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;

  for (const e of filteredEnquiries) {
    statusCounts.set(e.status, (statusCounts.get(e.status) ?? 0) + 1);
    if (e.status === "CONFIRMED" || e.status === "COMPLETED") confirmedOrCompletedCount += 1;
    if (e.status === "COMPLETED") completedCount += 1;
    if (e.status === "CANCELLED") cancelledCount += 1;

    const perf = shopPerfMap.get(e.shop_id);
    if (perf) {
      perf.totalEnquiries += 1;
      if (e.status === "CONFIRMED" || e.status === "COMPLETED") perf.confirmedOrCompletedCount += 1;
      if (e.status === "CANCELLED") perf.cancelledCount += 1;
    }

    const month = e.created_at.slice(0, 7);
    const curMonth = monthlyMap.get(month) ?? {
      month,
      totalEnquiries: 0,
      confirmedOrCompletedCount: 0,
      cancelledCount: 0,
    };
    curMonth.totalEnquiries += 1;
    if (e.status === "CONFIRMED" || e.status === "COMPLETED")
      curMonth.confirmedOrCompletedCount += 1;
    if (e.status === "CANCELLED") curMonth.cancelledCount += 1;
    monthlyMap.set(month, curMonth);
  }

  let totalPendingFollowUps = 0;
  let totalOverdueFollowUps = 0;
  let totalCompletedFollowUps = 0;

  for (const fu of (followUpRows ?? []) as EnquiryFollowUpRow[]) {
    const eff = computeEffectiveFollowUpStatus(fu.status, fu.scheduled_for, now);
    const perf = shopPerfMap.get(fu.shop_id);
    if (eff === "COMPLETED") {
      totalCompletedFollowUps += 1;
    } else if (eff === "OVERDUE") {
      totalOverdueFollowUps += 1;
      totalPendingFollowUps += 1;
      if (perf) {
        perf.overdueFollowUps += 1;
        perf.pendingFollowUps += 1;
      }
    } else if (eff === "DUE_TODAY" || eff === "PENDING") {
      totalPendingFollowUps += 1;
      if (perf) perf.pendingFollowUps += 1;
    }
  }

  const totalEnquiries = filteredEnquiries.length;
  const shopPerformance = Array.from(shopPerfMap.values()).sort(
    (a, b) => b.totalEnquiries - a.totalEnquiries,
  );

  return {
    window,
    platformTotals: {
      totalEnquiries,
      confirmedOrCompletedCount,
      completedCount,
      cancelledCount,
      conversionRatePct:
        totalEnquiries > 0
          ? Math.round((confirmedOrCompletedCount / totalEnquiries) * 1000) / 10
          : null,
      totalPendingFollowUps,
      totalOverdueFollowUps,
      totalCompletedFollowUps,
      activeShopsWithEnquiries: shopPerformance.filter((s) => s.totalEnquiries > 0).length,
    },
    statusDistribution: ADMIN_ALL_ENQUIRY_STATUSES.map((status) => ({
      status,
      count: statusCounts.get(status) ?? 0,
    })),
    shopPerformance,
    monthlyTrends: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
    recentEnquiries: filteredEnquiries.slice(0, 25).map((e) => ({
      id: e.id,
      enquiryNo: e.enquiry_no,
      shopId: e.shop_id,
      shopName: shopMap.get(e.shop_id)?.name ?? "Approved Shop",
      buildName: e.build_name,
      status: e.status,
      compatibilityStatus: e.compatibility_status,
      createdAt: e.created_at,
      updatedAt: e.updated_at,
    })),
  };
}
