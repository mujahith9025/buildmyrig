import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/errors";
import { assertApprovedShopAccess, assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";

const baseCustomer: AuthenticatedContext = {
  userId: "00000000-0000-4000-8000-000000000001",
  email: "customer@example.com",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Aarav Rao",
  shopId: null,
  shopApprovalStatus: null,
};

describe("RBAC & Shop Approval Guards", () => {
  it("denies CUSTOMER access to SHOP_OWNER and SUPER_ADMIN resources", () => {
    expect(() => assertRoleAccess(baseCustomer, ["SUPER_ADMIN"])).toThrow(AppError);
    expect(() => assertApprovedShopAccess(baseCustomer)).toThrow(AppError);
  });

  it("denies pending or rejected shop owners operational shop access", () => {
    const pendingOwner: AuthenticatedContext = {
      ...baseCustomer,
      role: "SHOP_OWNER",
      shopId: "00000000-0000-4000-8000-000000000010",
      shopApprovalStatus: "PENDING_APPROVAL",
    };

    expect(() => assertApprovedShopAccess(pendingOwner)).toThrow(AppError);
  });

  it("permits approved SHOP_OWNER and blocks suspended accounts", () => {
    const approvedOwner: AuthenticatedContext = {
      ...baseCustomer,
      role: "SHOP_OWNER",
      shopId: "00000000-0000-4000-8000-000000000010",
      shopApprovalStatus: "APPROVED",
    };
    expect(assertApprovedShopAccess(approvedOwner)).toEqual(approvedOwner);

    const suspendedAdmin: AuthenticatedContext = {
      ...baseCustomer,
      role: "SUPER_ADMIN",
      accountStatus: "SUSPENDED",
    };
    expect(() => assertRoleAccess(suspendedAdmin, ["SUPER_ADMIN"])).toThrow(AppError);
  });
});
