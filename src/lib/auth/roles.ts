import type {
  AccountStatus,
  AppRole,
  ShopApprovalStatus,
  ShopMemberRole,
} from "@/types/database.types";

export const APP_ROLES: Record<AppRole, AppRole> = {
  CUSTOMER: "CUSTOMER",
  SHOP_OWNER: "SHOP_OWNER",
  SUPER_ADMIN: "SUPER_ADMIN",
};

export interface AuthenticatedContext {
  userId: string;
  email: string;
  role: AppRole;
  accountStatus: AccountStatus;
  fullName: string;
  shopId: string | null;
  shopApprovalStatus: ShopApprovalStatus | null;
  shopMemberRole?: ShopMemberRole | null;
}

export function isRoleAllowed(role: AppRole, allowedRoles: readonly AppRole[]): boolean {
  return allowedRoles.includes(role);
}
