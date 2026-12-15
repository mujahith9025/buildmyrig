import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  buildGoogleOAuthCallbackUrl,
  getLoginPathForPortal,
  parsePortalRoleParam,
  resolveLoginNoticeMessage,
} from "@/lib/auth/oauth";
import { completeAuthCallback } from "@/lib/auth/oauth-callback";
import type { Database } from "@/types/database.types";

function createTableChain(results: { maybeSingle?: unknown; updateError?: unknown }) {
  const chain: Record<string, unknown> = {};
  const returnChain = () => chain;
  chain.select = vi.fn(returnChain);
  chain.eq = vi.fn(returnChain);
  chain.is = vi.fn(returnChain);
  chain.update = vi.fn(returnChain);
  chain.maybeSingle = vi.fn(() =>
    Promise.resolve({ data: results.maybeSingle ?? null, error: null }),
  );
  chain.then = (resolve: (val: unknown) => void) => resolve({ error: results.updateError ?? null });
  return chain;
}

function makeCallbackSupabaseMock(options: {
  exchangeError?: unknown;
  user?: {
    id: string;
    email_confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null;
  profile?: {
    id: string;
    role: "CUSTOMER" | "SHOP_OWNER" | "SUPER_ADMIN";
    account_status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
    full_name: string;
    email_verified_at: string | null;
  } | null;
  ownedShop?: { approval_status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" } | null;
  member?: { shop_id: string } | null;
  memberShop?: { approval_status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" } | null;
}) {
  const signOut = vi.fn().mockResolvedValue({ error: null });
  const profileChain = createTableChain({ maybeSingle: options.profile ?? null });
  let shopsCallCount = 0;

  const client = {
    auth: {
      exchangeCodeForSession: vi.fn().mockResolvedValue({ error: options.exchangeError ?? null }),
      getUser: vi.fn().mockResolvedValue({ data: { user: options.user ?? null } }),
      signOut,
    },
    from: vi.fn((table: string) => {
      if (table === "profiles") {
        return profileChain;
      }
      if (table === "shops") {
        shopsCallCount += 1;
        return createTableChain({
          maybeSingle:
            shopsCallCount === 1 ? (options.ownedShop ?? null) : (options.memberShop ?? null),
        });
      }
      if (table === "shop_members") {
        return createTableChain({ maybeSingle: options.member ?? null });
      }
      return createTableChain({});
    }),
  };

  return {
    client: client as unknown as SupabaseClient<Database>,
    signOut,
    profileUpdate: profileChain.update as ReturnType<typeof vi.fn>,
  };
}

describe("Google OAuth Helpers & Portal Callback Enforcement", () => {
  it("parses valid portal roles and builds safe portal-scoped Google callback URLs", () => {
    expect(parsePortalRoleParam("CUSTOMER")).toBe("CUSTOMER");
    expect(parsePortalRoleParam("SHOP_OWNER")).toBe("SHOP_OWNER");
    expect(parsePortalRoleParam("SUPER_ADMIN")).toBe("SUPER_ADMIN");
    expect(parsePortalRoleParam("OTHER")).toBeUndefined();

    expect(getLoginPathForPortal("CUSTOMER")).toBe("/login");
    expect(getLoginPathForPortal("SHOP_OWNER")).toBe("/shop/login");
    expect(getLoginPathForPortal("SUPER_ADMIN")).toBe("/admin/login");
    expect(getLoginPathForPortal(undefined)).toBe("/login");

    expect(
      buildGoogleOAuthCallbackUrl("https://buildmyrig.in", "SHOP_OWNER", "/shop/enquiries"),
    ).toBe("https://buildmyrig.in/auth/callback?portal=SHOP_OWNER&next=%2Fshop%2Fenquiries");

    expect(buildGoogleOAuthCallbackUrl("https://buildmyrig.in", "CUSTOMER", "//evil.com")).toBe(
      "https://buildmyrig.in/auth/callback?portal=CUSTOMER",
    );

    expect(resolveLoginNoticeMessage(null, "admin_role_required")).toContain(
      "Administrative credentials",
    );
    expect(resolveLoginNoticeMessage(null, "oauth_cancelled")).toContain("cancelled");
  });

  it("returns OAuth cancellations and missing codes back to the originating portal login", async () => {
    const cancelled = await completeAuthCallback({
      code: null,
      type: null,
      requestedNext: null,
      rawPortal: "SHOP_OWNER",
      oauthError: "access_denied",
      supabase: null,
    });
    expect(cancelled).toBe("/shop/login?error=oauth_cancelled");

    const missingCode = await completeAuthCallback({
      code: null,
      type: null,
      requestedNext: null,
      rawPortal: "SUPER_ADMIN",
      oauthError: null,
      supabase: null,
    });
    expect(missingCode).toBe("/admin/login?error=missing_auth_code");
  });

  it("signs out non-matching roles when signing in through /admin/login or /shop/login", async () => {
    const adminMock = makeCallbackSupabaseMock({
      user: { id: "u-1", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "u-1",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Customer User",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
    });

    const adminRedirect = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: "/admin/dashboard",
      rawPortal: "SUPER_ADMIN",
      oauthError: null,
      supabase: adminMock.client,
    });

    expect(adminMock.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(adminRedirect).toBe("/admin/login?error=admin_role_required");

    const shopMock = makeCallbackSupabaseMock({
      user: { id: "u-2", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "u-2",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Customer User",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
    });

    const shopRedirect = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: "/shop/dashboard",
      rawPortal: "SHOP_OWNER",
      oauthError: null,
      supabase: shopMock.client,
    });

    expect(shopMock.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(shopRedirect).toBe("/shop/login?error=shop_role_required");
  });

  it("routes approved shop owners, pending shop owners, super admins, and customers safely while syncing profile metadata", async () => {
    const approvedShopMock = makeCallbackSupabaseMock({
      user: {
        id: "owner-1",
        email_confirmed_at: "2026-12-15T00:00:00Z",
        user_metadata: { name: "Mohamed Ibrahim J" },
      },
      profile: {
        id: "owner-1",
        role: "SHOP_OWNER",
        account_status: "ACTIVE",
        full_name: "",
        email_verified_at: null,
      },
      ownedShop: { approval_status: "APPROVED" },
    });

    const shopTarget = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: "/shop/enquiries",
      rawPortal: "SHOP_OWNER",
      oauthError: null,
      supabase: approvedShopMock.client,
    });
    expect(shopTarget).toBe("/shop/enquiries");
    expect(approvedShopMock.profileUpdate).toHaveBeenCalledWith({
      email_verified_at: "2026-12-15T00:00:00Z",
      full_name: "Mohamed Ibrahim J",
    });

    const pendingMemberMock = makeCallbackSupabaseMock({
      user: { id: "owner-2", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "owner-2",
        role: "SHOP_OWNER",
        account_status: "ACTIVE",
        full_name: "Pending Owner",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
      ownedShop: null,
      member: { shop_id: "shop-99" },
      memberShop: { approval_status: "PENDING_APPROVAL" },
    });

    const pendingTarget = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: "/shop/dashboard",
      rawPortal: "SHOP_OWNER",
      oauthError: null,
      supabase: pendingMemberMock.client,
    });
    expect(pendingTarget).toBe("/shop/pending");

    const superAdminMock = makeCallbackSupabaseMock({
      user: { id: "admin-1", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "admin-1",
        role: "SUPER_ADMIN",
        account_status: "ACTIVE",
        full_name: "Platform Founder",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
    });
    const adminTarget = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: null,
      rawPortal: "SUPER_ADMIN",
      oauthError: null,
      supabase: superAdminMock.client,
    });
    expect(adminTarget).toBe("/admin/dashboard");

    const customerOpenRedirectMock = makeCallbackSupabaseMock({
      user: { id: "cust-1", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "cust-1",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Customer",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
    });
    const safeCustomerTarget = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: "/admin/dashboard",
      rawPortal: "CUSTOMER",
      oauthError: null,
      supabase: customerOpenRedirectMock.client,
    });
    expect(safeCustomerTarget).toBe("/my-builds");
  });

  it("blocks suspended accounts and preserves password recovery redirect", async () => {
    const suspendedMock = makeCallbackSupabaseMock({
      user: { id: "susp-1", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "susp-1",
        role: "CUSTOMER",
        account_status: "SUSPENDED",
        full_name: "Suspended",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
    });
    const suspendedTarget = await completeAuthCallback({
      code: "pkce-code",
      type: null,
      requestedNext: null,
      rawPortal: "CUSTOMER",
      oauthError: null,
      supabase: suspendedMock.client,
    });
    expect(suspendedMock.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(suspendedTarget).toBe("/login?error=account_suspended");

    const recoveryMock = makeCallbackSupabaseMock({
      user: { id: "rec-1", email_confirmed_at: "2026-12-15T00:00:00Z" },
      profile: {
        id: "rec-1",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Recovering",
        email_verified_at: "2026-12-15T00:00:00Z",
      },
    });
    const recoveryTarget = await completeAuthCallback({
      code: "pkce-code",
      type: "recovery",
      requestedNext: "/reset-password",
      rawPortal: null,
      oauthError: null,
      supabase: recoveryMock.client,
    });
    expect(recoveryTarget).toBe("/reset-password");
  });
});
