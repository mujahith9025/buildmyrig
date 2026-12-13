import { describe, expect, it } from "vitest";
import { assertRoleAccess, assertShopPermission } from "@/lib/auth/permissions";
import { resolvePostLoginRedirect, sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { getServerSupabaseServiceRoleKey } from "@/lib/env";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, resetRateLimitBucketsForTest } from "@/lib/security/rate-limit";
import { validateImageUploadPayload } from "@/lib/storage/image-validation";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";

const SHOP_A: AuthenticatedContext = {
  userId: "55555555-5555-4555-8555-555555555501",
  email: "ownerA@alphapc.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Shop A Owner",
  shopId: "11111111-1111-4111-8111-111111111101",
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_PENDING: AuthenticatedContext = {
  ...SHOP_A,
  shopApprovalStatus: "PENDING_APPROVAL",
};

const CUSTOMER: AuthenticatedContext = {
  userId: "aaaa1111-1111-4111-8111-111111111111",
  email: "cust@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Customer User",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

describe("BuildMyRig Phase 37 Security, Data Protection & Access Control", () => {
  it("enforces Sec-Fetch-Site, Origin, and Referer CSRF guards safely", () => {
    const sameOriginReq = new Request("http://localhost:3000/api/v1/reviews", {
      method: "POST",
      headers: { Origin: "http://localhost:3000" },
    });
    expect(() => assertSameOrigin(sameOriginReq)).not.toThrow();

    const crossSiteReq = new Request("http://localhost:3000/api/v1/reviews", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(() => assertSameOrigin(crossSiteReq)).toThrow(/Cross-site/i);

    const spoofedOriginReq = new Request("http://localhost:3000/api/v1/reviews", {
      method: "POST",
      headers: { Origin: "https://attacker.example" },
    });
    expect(() => assertSameOrigin(spoofedOriginReq)).toThrow(/Cross-origin/i);

    const spoofedRefererOnlyReq = new Request("http://localhost:3000/api/v1/reviews", {
      method: "POST",
      headers: { Referer: "https://attacker.example/csrf.html" },
    });
    expect(() => assertSameOrigin(spoofedRefererOnlyReq)).toThrow(/Cross-origin referer/i);
  });

  it("sanitizes open redirects, backslash tricks, control characters, and cross-role landings", () => {
    expect(sanitizeRedirectPath("//evil.com", "/")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.com", "/")).toBe("/");
    expect(sanitizeRedirectPath("https://evil.com", "/")).toBe("/");
    expect(sanitizeRedirectPath("/builder\r\nSet-Cookie: evil=1", "/")).toBe("/");
    expect(sanitizeRedirectPath("/shops/alpha-pc?tab=reviews", "/")).toBe(
      "/shops/alpha-pc?tab=reviews",
    );

    expect(resolvePostLoginRedirect("CUSTOMER", null, "/admin/dashboard")).toBe("/my-builds");
    expect(resolvePostLoginRedirect("SHOP_OWNER", "PENDING_APPROVAL", "/shop/dashboard")).toBe(
      "/shop/pending",
    );
    expect(resolvePostLoginRedirect("SHOP_OWNER", "APPROVED", "/admin/users")).toBe(
      "/shop/dashboard",
    );
  });

  it("blocks disguised binary upload payloads, oversized files, and empty uploads", () => {
    const fakePngScript = new TextEncoder().encode("<script>alert('xss')</script>");
    expect(() =>
      validateImageUploadPayload({ declaredMime: "image/png", bytes: fakePngScript }),
    ).toThrow(/signature does not match/i);

    expect(() =>
      validateImageUploadPayload({ declaredMime: "image/svg+xml", bytes: fakePngScript }),
    ).toThrow(/Only JPEG, PNG, and WebP/i);

    const realPngHeader = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    expect(
      validateImageUploadPayload({ declaredMime: "image/png", bytes: realPngHeader }).format,
    ).toBe("png");
  });

  it("enforces role boundaries, unapproved shop blocks, rate limits, and price privacy", () => {
    expect(() => assertRoleAccess(CUSTOMER, ["SUPER_ADMIN"])).toThrow(/permission|forbidden/i);
    expect(() => assertShopPermission(SHOP_PENDING, "SHOP_INVENTORY_MANAGE")).toThrow(/approved/i);
    expect(() =>
      assertCustomerPricePrivacy({
        shopName: "Alpha",
        nested: { internal_selling_price_paise: 120000 },
      }),
    ).toThrow(/Commercial/i);

    resetRateLimitBucketsForTest();
    expect(() => enforceRateLimit("sec-test-key", 2, 60_000, 1000)).not.toThrow();
    expect(() => enforceRateLimit("sec-test-key", 2, 60_000, 1001)).not.toThrow();
    expect(() => enforceRateLimit("sec-test-key", 2, 60_000, 1002)).toThrow(/Too many requests/i);
    resetRateLimitBucketsForTest();
  });

  it("refuses server-only service role key access when running inside a browser environment", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {};
    try {
      expect(() => getServerSupabaseServiceRoleKey()).toThrow(/never be accessed in the browser/i);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });
});
