import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getLoginPathForPortal, parsePortalRoleParam } from "@/lib/auth/oauth";
import { resolvePostLoginRedirect, sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { Database, ShopApprovalStatus } from "@/types/database.types";

export interface AuthCallbackInput {
  code: string | null;
  type: string | null;
  requestedNext: string | null;
  rawPortal: string | null;
  oauthError: string | null;
  supabase: SupabaseClient<Database> | null;
}

function buildLoginErrorPath(
  loginPath: "/login" | "/shop/login" | "/admin/login",
  errorCode: string,
): string {
  return `${loginPath}?error=${encodeURIComponent(errorCode)}`;
}

async function resolveShopApprovalStatus(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<ShopApprovalStatus | null> {
  const { data: ownedShop } = await supabase
    .from("shops")
    .select("approval_status")
    .eq("owner_user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (ownedShop) {
    return ownedShop.approval_status;
  }

  const { data: member } = await supabase
    .from("shop_members")
    .select("shop_id")
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (!member) {
    return null;
  }

  const { data: memberShop } = await supabase
    .from("shops")
    .select("approval_status")
    .eq("id", member.shop_id)
    .is("deleted_at", null)
    .maybeSingle();

  return memberShop?.approval_status ?? null;
}

/**
 * Completes Supabase PKCE callback (OAuth, email verification, or password recovery)
 * with portal role validation and safe internal redirect resolution.
 */
export async function completeAuthCallback(input: AuthCallbackInput): Promise<string> {
  const portalRole = parsePortalRoleParam(input.rawPortal);
  const loginPath = getLoginPathForPortal(portalRole);

  if (input.oauthError) {
    const errorCode = input.oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed";
    return buildLoginErrorPath(loginPath, errorCode);
  }

  if (!input.code) {
    return buildLoginErrorPath(loginPath, "missing_auth_code");
  }

  if (!input.supabase) {
    return buildLoginErrorPath(loginPath, "supabase_not_configured");
  }

  const { error: exchangeError } = await input.supabase.auth.exchangeCodeForSession(input.code);
  if (exchangeError) {
    return buildLoginErrorPath(
      loginPath,
      portalRole ? "oauth_failed" : "verification_link_invalid",
    );
  }

  const {
    data: { user },
  } = await input.supabase.auth.getUser();

  if (!user) {
    return buildLoginErrorPath(loginPath, "oauth_failed");
  }

  const { data: profile } = await input.supabase
    .from("profiles")
    .select("id, role, account_status, full_name, email_verified_at")
    .eq("id", user.id)
    .maybeSingle();

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const oauthNameCandidate =
    typeof metadata.full_name === "string" && metadata.full_name.trim().length > 0
      ? metadata.full_name.trim()
      : typeof metadata.name === "string" && metadata.name.trim().length > 0
        ? metadata.name.trim()
        : null;

  const profilePatch: Database["public"]["Tables"]["profiles"]["Update"] = {};
  if (user.email_confirmed_at && !profile?.email_verified_at) {
    profilePatch.email_verified_at = user.email_confirmed_at;
  }
  if (
    profile &&
    (!profile.full_name || profile.full_name.trim().length === 0) &&
    oauthNameCandidate
  ) {
    profilePatch.full_name = oauthNameCandidate;
  }

  if (Object.keys(profilePatch).length > 0) {
    await input.supabase.from("profiles").update(profilePatch).eq("id", user.id);
  }

  if (
    !profile ||
    profile.account_status === "SUSPENDED" ||
    profile.account_status === "DEACTIVATED"
  ) {
    await input.supabase.auth.signOut({ scope: "local" });
    return buildLoginErrorPath(loginPath, "account_suspended");
  }

  if (portalRole === "SUPER_ADMIN" && profile.role !== "SUPER_ADMIN") {
    await input.supabase.auth.signOut({ scope: "local" });
    return buildLoginErrorPath("/admin/login", "admin_role_required");
  }

  if (portalRole === "SHOP_OWNER" && profile.role !== "SHOP_OWNER") {
    await input.supabase.auth.signOut({ scope: "local" });
    return buildLoginErrorPath("/shop/login", "shop_role_required");
  }

  if (input.type === "recovery") {
    return sanitizeRedirectPath(input.requestedNext, "/reset-password");
  }

  const shopApprovalStatus =
    profile.role === "SHOP_OWNER"
      ? await resolveShopApprovalStatus(input.supabase, profile.id)
      : null;

  const requestedNext = input.requestedNext ?? (portalRole ? null : "/account");
  return resolvePostLoginRedirect(profile.role, shopApprovalStatus, requestedNext);
}
