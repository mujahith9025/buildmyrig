import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { resolvePostLoginRedirect } from "@/lib/auth/redirects";
import { getPublicEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { dispatchNotification } from "@/services/notification.service";
import type { CustomerRegisterInput, LoginInput, ShopApplyInput } from "@/lib/validation/auth";
import type { AppRole, Database, ShopApprovalStatus } from "@/types/database.types";

export interface AuthServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
  siteUrl?: string;
}

export interface LoginOutcome {
  userId: string;
  email: string;
  role: AppRole;
  fullName: string;
  shopId: string | null;
  shopApprovalStatus: ShopApprovalStatus | null;
  redirectTo: string;
}

export interface RegisterOutcome {
  userId: string;
  email: string;
  role: "CUSTOMER";
  emailVerificationRequired: boolean;
  message: string;
}

export interface ShopApplyOutcome {
  userId: string;
  shopId: string;
  shopSlug: string;
  approvalStatus: "PENDING_APPROVAL";
  redirectTo: string;
}

async function resolveServerSupabase(deps?: AuthServiceDeps): Promise<SupabaseClient<Database>> {
  const client = deps?.supabase !== undefined ? deps.supabase : await getSupabaseServerClient();
  if (!client) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase authentication is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      503,
    );
  }
  return client;
}

function resolveSiteUrl(deps?: AuthServiceDeps): string {
  return deps?.siteUrl ?? getPublicEnv().NEXT_PUBLIC_SITE_URL;
}

function buildShopSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "shop"}-${suffix}`;
}

export function hashInviteToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

export async function registerCustomer(
  input: CustomerRegisterInput,
  deps?: AuthServiceDeps,
): Promise<RegisterOutcome> {
  const supabase = await resolveServerSupabase(deps);
  const siteUrl = resolveSiteUrl(deps);
  const acceptedTermsAt = new Date().toISOString();

  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/account`,
      data: {
        full_name: input.fullName,
        phone: input.phone,
        default_city: input.city,
        default_state: input.state ?? null,
        default_pincode: input.pincode ?? null,
        accepted_terms_at: acceptedTermsAt,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (
      msg.includes("already registered") ||
      msg.includes("already exists") ||
      error.status === 422
    ) {
      throw new AppError(
        "EMAIL_ALREADY_REGISTERED",
        "An account with this email address already exists. Please sign in instead.",
        409,
      );
    }
    throw new AppError(
      "BAD_REQUEST",
      "Unable to complete registration. Verify your details and retry.",
      400,
    );
  }

  // Supabase obfuscates duplicate emails by returning an empty identities array when email confirm is enabled
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new AppError(
      "EMAIL_ALREADY_REGISTERED",
      "An account with this email address already exists. Please sign in or recover your password.",
      409,
    );
  }

  if (!data.user) {
    throw new AppError("INTERNAL_ERROR", "Account creation did not return a user record.", 500);
  }

  const verificationRequired = !data.session;
  return {
    userId: data.user.id,
    email: input.email,
    role: "CUSTOMER",
    emailVerificationRequired: verificationRequired,
    message: verificationRequired
      ? "Account created. Check your inbox to verify your email address before submitting enquiries."
      : "Account created successfully.",
  };
}

export async function loginWithPassword(
  input: LoginInput,
  portalRole?: AppRole,
  deps?: AuthServiceDeps,
): Promise<LoginOutcome> {
  const supabase = await resolveServerSupabase(deps);

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (authError || !authData.user) {
    const msg = authError?.message.toLowerCase() ?? "";
    if (msg.includes("email not confirmed")) {
      throw new AppError(
        "EMAIL_NOT_VERIFIED",
        "Please verify your email address before signing in.",
        403,
      );
    }
    throw new AppError("UNAUTHENTICATED", "Invalid email or password.", 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, account_status, full_name, email")
    .eq("id", authData.user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError("FORBIDDEN", "Account profile record could not be verified.", 403);
  }

  if (profile.account_status === "SUSPENDED" || profile.account_status === "DEACTIVATED") {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError(
      "ACCOUNT_SUSPENDED",
      "Your account is suspended or deactivated. Contact support for assistance.",
      403,
    );
  }

  if (portalRole === "SUPER_ADMIN" && profile.role !== "SUPER_ADMIN") {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError(
      "FORBIDDEN",
      "Administrative credentials are required for this portal.",
      403,
    );
  }

  if (portalRole === "SHOP_OWNER" && profile.role !== "SHOP_OWNER") {
    await supabase.auth.signOut({ scope: "local" });
    throw new AppError(
      "FORBIDDEN",
      "Approved shop owner credentials are required for this portal.",
      403,
    );
  }

  let shopId: string | null = null;
  let shopApprovalStatus: ShopApprovalStatus | null = null;

  if (profile.role === "SHOP_OWNER") {
    const { data: shop } = await supabase
      .from("shops")
      .select("id, approval_status")
      .eq("owner_user_id", profile.id)
      .is("deleted_at", null)
      .maybeSingle();

    shopId = shop?.id ?? null;
    shopApprovalStatus = shop?.approval_status ?? null;
  }

  return {
    userId: profile.id,
    email: profile.email,
    role: profile.role,
    fullName: profile.full_name,
    shopId,
    shopApprovalStatus,
    redirectTo: resolvePostLoginRedirect(profile.role, shopApprovalStatus, input.next),
  };
}

export async function logoutUser(
  scope: "local" | "global" = "local",
  deps?: AuthServiceDeps,
): Promise<void> {
  const supabase = await resolveServerSupabase(deps);
  const { error } = await supabase.auth.signOut({ scope });
  if (error) {
    logEvent("warn", "Sign out returned warning", { message: error.message });
  }
}

export async function requestPasswordRecovery(
  email: string,
  deps?: AuthServiceDeps,
): Promise<{ message: string }> {
  const supabase = await resolveServerSupabase(deps);
  const siteUrl = resolveSiteUrl(deps);

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  if (error) {
    logEvent("warn", "Password recovery dispatch error", { errorMessage: error.message });
  }

  return {
    message: "If an account exists for that email address, a password recovery link has been sent.",
  };
}

export async function resetAuthenticatedPassword(
  newPassword: string,
  deps?: AuthServiceDeps,
): Promise<void> {
  const supabase = await resolveServerSupabase(deps);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new AppError(
      "UNAUTHENTICATED",
      "Your password recovery session has expired. Request a new reset link.",
      401,
    );
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new AppError(
      "BAD_REQUEST",
      "Unable to update password. Please choose a stronger password.",
      400,
    );
  }

  await supabase.auth.signOut({ scope: "others" });
}

export async function changeUserPassword(
  email: string,
  currentPassword: string,
  newPassword: string,
  deps?: AuthServiceDeps,
): Promise<void> {
  const supabase = await resolveServerSupabase(deps);

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });

  if (verifyError) {
    throw new AppError("UNAUTHENTICATED", "Current password is incorrect.", 401);
  }

  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (updateError) {
    throw new AppError("BAD_REQUEST", "Could not update password.", 400);
  }

  await supabase.auth.signOut({ scope: "others" });
}

export async function applyForShopOwner(
  input: ShopApplyInput,
  deps?: AuthServiceDeps,
): Promise<ShopApplyOutcome> {
  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  let matchedInvitationId: string | null = null;
  let linkedShopId: string | null = null;
  if (input.inviteToken) {
    const tokenHash = hashInviteToken(input.inviteToken);
    const { data: invite, error: inviteError } = await admin
      .from("shop_invitations")
      .select("id, shop_id, invitation_type, target_email, status, expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (
      inviteError ||
      !invite ||
      invite.status !== "PENDING" ||
      invite.invitation_type !== "NEW_SHOP" ||
      new Date(invite.expires_at).getTime() <= Date.now() ||
      invite.target_email.toLowerCase() !== input.email.toLowerCase()
    ) {
      throw new AppError(
        "INVALID_INVITE_TOKEN",
        "The shop invitation link is invalid, expired, or issued for another email.",
        400,
      );
    }
    matchedInvitationId = invite.id;
    linkedShopId = invite.shop_id ?? null;
  }

  // Prevent duplicate shop records sharing the same WhatsApp number or contact email unless rejected
  if (!linkedShopId) {
    const { data: conflictingShop } = await admin
      .from("shops")
      .select("id, approval_status")
      .or(`whatsapp_number.eq.${input.whatsappNumber},contact_email.eq.${input.contactEmail}`)
      .is("deleted_at", null)
      .neq("approval_status", "REJECTED")
      .maybeSingle();

    if (conflictingShop) {
      throw new AppError(
        "CONFLICT",
        "A shop registration with this WhatsApp number or contact email already exists.",
        409,
      );
    }
  }

  const { data: createdAuth, error: createError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: Boolean(matchedInvitationId),
    user_metadata: {
      full_name: input.fullName,
      phone: input.phone,
      default_city: input.city,
      default_state: input.state,
      default_pincode: input.pincode,
      accepted_terms_at: nowIso,
    },
  });

  if (createError || !createdAuth.user) {
    const msg = createError?.message.toLowerCase() ?? "";
    if (msg.includes("already") || msg.includes("exists")) {
      throw new AppError(
        "EMAIL_ALREADY_REGISTERED",
        "An account with this email already exists. Sign in or use another owner email.",
        409,
      );
    }
    throw new AppError("BAD_REQUEST", "Unable to create shop owner account.", 400);
  }

  const ownerId = createdAuth.user.id;

  const { error: profileRoleError } = await admin.from("profiles").upsert({
    id: ownerId,
    role: "SHOP_OWNER",
    account_status: "ACTIVE",
    full_name: input.fullName,
    email: input.email,
    phone: input.phone,
    default_city: input.city,
    default_state: input.state,
    default_pincode: input.pincode,
    accepted_terms_at: nowIso,
  });

  if (profileRoleError) {
    throw new AppError("INTERNAL_ERROR", "Failed to initialize shop owner profile.", 500);
  }

  let shopRow: { id: string; slug: string; approval_status: ShopApprovalStatus } | null = null;
  if (linkedShopId) {
    const { data: updatedExistingShop, error: linkShopError } = await admin
      .from("shops")
      .update({
        owner_user_id: ownerId,
        name: input.shopName,
        legal_business_name: input.legalBusinessName ?? null,
        gst_or_reg_no: input.gstOrRegNo ?? null,
        description: input.description ?? null,
        contact_email: input.contactEmail,
        contact_phone: input.contactPhone,
        whatsapp_number: input.whatsappNumber,
        address_line1: input.addressLine1,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        approval_status: "PENDING_APPROVAL",
        is_active: false,
      })
      .eq("id", linkedShopId)
      .select("id, slug, approval_status")
      .single();

    if (linkShopError || !updatedExistingShop) {
      throw new AppError("INTERNAL_ERROR", "Failed to associate shop invitation.", 500);
    }
    shopRow = updatedExistingShop;
  } else {
    const shopSlug = buildShopSlug(input.shopName);
    const { data: insertedShop, error: shopError } = await admin
      .from("shops")
      .insert({
        owner_user_id: ownerId,
        slug: shopSlug,
        name: input.shopName,
        legal_business_name: input.legalBusinessName ?? null,
        gst_or_reg_no: input.gstOrRegNo ?? null,
        description: input.description ?? null,
        contact_email: input.contactEmail,
        contact_phone: input.contactPhone,
        whatsapp_number: input.whatsappNumber,
        address_line1: input.addressLine1,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        approval_status: "PENDING_APPROVAL",
        is_active: false,
      })
      .select("id, slug, approval_status")
      .single();

    if (shopError || !insertedShop) {
      throw new AppError("INTERNAL_ERROR", "Failed to submit shop registration application.", 500);
    }
    shopRow = insertedShop;
  }

  await admin.from("shop_members").insert({
    shop_id: shopRow.id,
    user_id: ownerId,
    member_role: "OWNER",
    is_active: false,
  });

  if (matchedInvitationId) {
    await admin
      .from("shop_invitations")
      .update({ status: "ACCEPTED", accepted_at: nowIso })
      .eq("id", matchedInvitationId);

    await dispatchNotification(admin, {
      targetRole: "SUPER_ADMIN",
      eventType: "INVITATION_ACCEPTED",
      title: `Invitation Accepted: ${input.shopName}`,
      body: `${input.fullName} (${input.email}) accepted a shop invitation and awaits approval.`,
      entityType: "shop_invitations",
      entityId: matchedInvitationId,
    });
  }

  await dispatchNotification(admin, {
    targetRole: "SUPER_ADMIN",
    eventType: "NEW_SHOP_APPLICATION",
    title: `New Shop Application: ${input.shopName}`,
    body: `${input.shopName} (${input.city}) submitted an application for review.`,
    entityType: "shops",
    entityId: shopRow.id,
  });

  await admin.from("audit_logs").insert({
    actor_user_id: ownerId,
    actor_role: "SHOP_OWNER",
    action: "SHOP_APPLICATION_SUBMITTED",
    entity_type: "shops",
    entity_id: shopRow.id,
    after_state: {
      approval_status: "PENDING_APPROVAL",
      invited: Boolean(matchedInvitationId),
      linkedShopId,
    },
  });

  return {
    userId: ownerId,
    shopId: shopRow.id,
    shopSlug: shopRow.slug,
    approvalStatus: "PENDING_APPROVAL",
    redirectTo: "/shop/pending",
  };
}
