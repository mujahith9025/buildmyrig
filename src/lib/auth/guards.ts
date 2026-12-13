import "server-only";

import { AppError } from "@/lib/api/errors";
import {
  assertApprovedShopAccess,
  assertRoleAccess,
  assertShopPermission,
  type ShopPermission,
} from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { AppRole, ShopApprovalStatus, ShopMemberRole } from "@/types/database.types";

/**
 * Resolves the active user context from Supabase Auth + profiles + shops/shop_members.
 * Never trusts client-provided headers, shopId parameters, or client role claims.
 */
export async function getAuthenticatedContext(): Promise<AuthenticatedContext> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Authentication requires configured Supabase environment variables.",
      503,
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AppError("UNAUTHENTICATED", "Authentication is required.", 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, account_status, full_name, email")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    throw new AppError("FORBIDDEN", "User profile record not found.", 403);
  }

  if (profile.account_status === "SUSPENDED" || profile.account_status === "DEACTIVATED") {
    throw new AppError("ACCOUNT_SUSPENDED", "This account is not active.", 403);
  }

  let shopId: string | null = null;
  let shopApprovalStatus: ShopApprovalStatus | null = null;
  let shopMemberRole: ShopMemberRole | null = null;

  if (profile.role === "SHOP_OWNER") {
    const { data: ownedShop } = await supabase
      .from("shops")
      .select("id, approval_status")
      .eq("owner_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (ownedShop) {
      shopId = ownedShop.id;
      shopApprovalStatus = ownedShop.approval_status;
      shopMemberRole = "OWNER";
    } else {
      const { data: membership } = await supabase
        .from("shop_members")
        .select("shop_id, member_role, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (membership) {
        const { data: memberShop } = await supabase
          .from("shops")
          .select("id, approval_status")
          .eq("id", membership.shop_id)
          .is("deleted_at", null)
          .maybeSingle();

        if (memberShop) {
          shopId = memberShop.id;
          shopApprovalStatus = memberShop.approval_status;
          shopMemberRole = membership.member_role;
        }
      }
    }
  }

  return {
    userId: profile.id,
    email: profile.email,
    role: profile.role,
    accountStatus: profile.account_status,
    fullName: profile.full_name,
    shopId,
    shopApprovalStatus,
    shopMemberRole,
  };
}

export async function requireRole(allowedRoles: readonly AppRole[]): Promise<AuthenticatedContext> {
  const context = await getAuthenticatedContext();
  return assertRoleAccess(context, allowedRoles);
}

export async function requireApprovedShop(): Promise<AuthenticatedContext> {
  const context = await getAuthenticatedContext();
  return assertApprovedShopAccess(context);
}

export async function requireShopPermission(
  permission: ShopPermission,
): Promise<AuthenticatedContext & { shopId: string; shopMemberRole: ShopMemberRole }> {
  const context = await getAuthenticatedContext();
  return assertShopPermission(context, permission);
}

export async function requireSuperAdmin(): Promise<AuthenticatedContext> {
  return requireRole(["SUPER_ADMIN"]);
}
