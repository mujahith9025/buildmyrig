import { AppError } from "@/lib/api/errors";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import type { AppRole, ShopMemberRole } from "@/types/database.types";

export type ShopPermission =
  | "SHOP_DASHBOARD_VIEW"
  | "SHOP_PROFILE_EDIT"
  | "SHOP_STORAGE_UPLOAD"
  | "SHOP_STATUS_TOGGLE"
  | "SHOP_MEMBERS_MANAGE"
  | "SHOP_SETTINGS_MANAGE"
  | "SHOP_INVENTORY_MANAGE"
  | "SHOP_ENQUIRY_VIEW"
  | "SHOP_ENQUIRY_MANAGE"
  | "SHOP_ENQUIRY_NOTE_ADD"
  | "SHOP_ENQUIRY_CUSTOMER_PII_VIEW"
  | "SHOP_ENQUIRY_STATUS_TERMINAL"
  | "SHOP_REPORTS_VIEW"
  | "SHOP_REPORTS_EXPORT"
  | "SHOP_REVIEW_VIEW"
  | "SHOP_REVIEW_RESPOND"
  | "SHOP_REVIEW_FLAG";

const SHOP_PERMISSION_MATRIX: Record<ShopMemberRole, ReadonlySet<ShopPermission>> = {
  OWNER: new Set([
    "SHOP_DASHBOARD_VIEW",
    "SHOP_PROFILE_EDIT",
    "SHOP_STORAGE_UPLOAD",
    "SHOP_STATUS_TOGGLE",
    "SHOP_MEMBERS_MANAGE",
    "SHOP_SETTINGS_MANAGE",
    "SHOP_INVENTORY_MANAGE",
    "SHOP_ENQUIRY_VIEW",
    "SHOP_ENQUIRY_MANAGE",
    "SHOP_ENQUIRY_NOTE_ADD",
    "SHOP_ENQUIRY_CUSTOMER_PII_VIEW",
    "SHOP_ENQUIRY_STATUS_TERMINAL",
    "SHOP_REPORTS_VIEW",
    "SHOP_REPORTS_EXPORT",
    "SHOP_REVIEW_VIEW",
    "SHOP_REVIEW_RESPOND",
    "SHOP_REVIEW_FLAG",
  ]),
  MANAGER: new Set([
    "SHOP_DASHBOARD_VIEW",
    "SHOP_PROFILE_EDIT",
    "SHOP_STORAGE_UPLOAD",
    "SHOP_INVENTORY_MANAGE",
    "SHOP_ENQUIRY_VIEW",
    "SHOP_ENQUIRY_MANAGE",
    "SHOP_ENQUIRY_NOTE_ADD",
    "SHOP_ENQUIRY_CUSTOMER_PII_VIEW",
    "SHOP_ENQUIRY_STATUS_TERMINAL",
    "SHOP_REPORTS_VIEW",
    "SHOP_REPORTS_EXPORT",
    "SHOP_REVIEW_VIEW",
    "SHOP_REVIEW_RESPOND",
    "SHOP_REVIEW_FLAG",
  ]),
  STAFF: new Set([
    "SHOP_DASHBOARD_VIEW",
    "SHOP_INVENTORY_MANAGE",
    "SHOP_ENQUIRY_VIEW",
    "SHOP_ENQUIRY_MANAGE",
    "SHOP_ENQUIRY_NOTE_ADD",
    "SHOP_REVIEW_VIEW",
  ]),
};

export function hasShopPermission(
  memberRole: ShopMemberRole | null | undefined,
  permission: ShopPermission,
): boolean {
  if (!memberRole) {
    return false;
  }
  return SHOP_PERMISSION_MATRIX[memberRole].has(permission);
}

/**
 * Pure role authorization check usable across server routes and unit tests.
 */
export function assertRoleAccess(
  context: AuthenticatedContext,
  allowedRoles: readonly AppRole[],
): AuthenticatedContext {
  if (context.accountStatus === "SUSPENDED" || context.accountStatus === "DEACTIVATED") {
    throw new AppError("ACCOUNT_SUSPENDED", "This account has been suspended or deactivated.", 403);
  }

  if (!allowedRoles.includes(context.role)) {
    throw new AppError("FORBIDDEN", "You do not have permission to access this resource.", 403);
  }

  return context;
}

/**
 * Pure shop-approval guard for operational shop owner/member routes and endpoints.
 */
export function assertApprovedShopAccess(context: AuthenticatedContext): AuthenticatedContext {
  assertRoleAccess(context, ["SHOP_OWNER"]);
  if (!context.shopId || context.shopApprovalStatus !== "APPROVED") {
    throw new AppError(
      "SHOP_NOT_APPROVED",
      "Shop operations require an approved and active shop profile.",
      403,
    );
  }
  return context;
}

/**
 * Enforces both approved shop ownership/membership and granular role privilege (OWNER vs MANAGER vs STAFF).
 */
export function assertShopPermission(
  context: AuthenticatedContext,
  permission: ShopPermission,
): AuthenticatedContext & { shopId: string; shopMemberRole: ShopMemberRole } {
  assertApprovedShopAccess(context);
  const memberRole = context.shopMemberRole ?? null;
  if (!context.shopId || !hasShopPermission(memberRole, permission)) {
    throw new AppError(
      "FORBIDDEN",
      `Shop permission '${permission}' requires elevated shop role authorization.`,
      403,
    );
  }
  return {
    ...context,
    shopId: context.shopId,
    shopMemberRole: memberRole!,
  };
}
