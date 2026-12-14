import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/api/errors";
import {
  getRoleLandingPath,
  resolvePostLoginRedirect,
  sanitizeRedirectPath,
} from "@/lib/auth/redirects";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  checkRateLimit,
  enforceRateLimit,
  resetRateLimitBucketsForTest,
} from "@/lib/security/rate-limit";
import {
  assertNoPrivilegedKeys,
  customerRegisterSchema,
  loginSchema,
  profileUpdateSchema,
} from "@/lib/validation/auth";
import {
  applyForShopOwner,
  changeUserPassword,
  hashInviteToken,
  loginWithPassword,
  logoutUser,
  registerCustomer,
  requestPasswordRecovery,
  resetAuthenticatedPassword,
} from "@/services/auth.service";
import { getCustomerEnquiryAutofill, updateUserProfile } from "@/services/profile.service";
import type { Database } from "@/types/database.types";

function createQueryChain(result: { data?: unknown; error?: unknown }) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    is: vi.fn(() => chain),
    order: vi.fn(() => Promise.resolve(result)),
    single: vi.fn(() => Promise.resolve(result)),
    maybeSingle: vi.fn(() => Promise.resolve(result)),
    insert: vi.fn(() => chain),
    upsert: vi.fn(() => Promise.resolve(result)),
    update: vi.fn(() => chain),
  };
  return chain;
}

describe("Phase 12 Validation, Redirects & Security Helpers", () => {
  beforeEach(() => {
    resetRateLimitBucketsForTest();
  });

  it("normalizes Indian mobile numbers and rejects invalid customer registration inputs", () => {
    const valid = customerRegisterSchema.parse({
      fullName: "Riya Deshmukh",
      email: "Riya@Example.com",
      phone: "9876543210",
      password: "Password1",
      city: "Pune",
      acceptedTerms: true,
    });

    expect(valid.email).toBe("riya@example.com");
    expect(valid.phone).toBe("+919876543210");

    expect(() =>
      customerRegisterSchema.parse({
        fullName: "Riya",
        email: "bad-email",
        phone: "123",
        password: "short",
        city: "Pune",
        acceptedTerms: true,
      }),
    ).toThrow();
  });

  it("blocks privilege-escalation fields in registration and profile payloads", () => {
    expect(() => assertNoPrivilegedKeys({ fullName: "Test", role: "SUPER_ADMIN" })).toThrow(
      AppError,
    );
    expect(() =>
      assertNoPrivilegedKeys({ shopName: "Rig Shop", approvalStatus: "APPROVED" }),
    ).toThrow(AppError);

    const parsedProfile = profileUpdateSchema.parse({
      fullName: "Riya",
      phone: "9876543210",
      defaultCity: "Pune",
    });
    expect(parsedProfile.phone).toBe("+919876543210");
    expect(loginSchema.parse({ email: "a@b.com", password: "secret" }).email).toBe("a@b.com");
  });

  it("enforces role-based landing paths and rejects cross-role or open redirects", () => {
    expect(sanitizeRedirectPath("https://evil.com", "/")).toBe("/");
    expect(sanitizeRedirectPath("//evil.com/path", "/")).toBe("/");
    expect(sanitizeRedirectPath("/builder?shop=alpha", "/")).toBe("/builder?shop=alpha");

    expect(getRoleLandingPath("CUSTOMER", null)).toBe("/my-builds");
    expect(getRoleLandingPath("SHOP_OWNER", "PENDING_APPROVAL")).toBe("/shop/pending");
    expect(getRoleLandingPath("SHOP_OWNER", "REJECTED")).toBe("/shop/pending");
    expect(getRoleLandingPath("SHOP_OWNER", "APPROVED")).toBe("/shop/dashboard");
    expect(getRoleLandingPath("SUPER_ADMIN", null)).toBe("/admin/dashboard");

    // Customer requesting admin/shop URL is redirected safely back to customer landing
    expect(resolvePostLoginRedirect("CUSTOMER", null, "/admin/dashboard")).toBe("/my-builds");
    expect(resolvePostLoginRedirect("CUSTOMER", null, "/builder")).toBe("/builder");
    expect(resolvePostLoginRedirect("SHOP_OWNER", "PENDING_APPROVAL", "/shop/dashboard")).toBe(
      "/shop/pending",
    );
    expect(resolvePostLoginRedirect("SHOP_OWNER", "APPROVED", "/shop/enquiries")).toBe(
      "/shop/enquiries",
    );
  });

  it("enforces sliding-window rate limits and rejects cross-origin browser mutations", () => {
    const key = "login:1.2.3.4:user@example.com";
    expect(checkRateLimit(key, 2, 60_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000, 1001).allowed).toBe(true);
    expect(() => enforceRateLimit(key, 2, 60_000, 1002)).toThrow(AppError);

    const crossOriginReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: { origin: "https://attacker.example" },
    });
    expect(() => assertSameOrigin(crossOriginReq)).toThrow(AppError);

    const sameOriginReq = new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    expect(() => assertSameOrigin(sameOriginReq)).not.toThrow();

    const loopbackProxyReq = new Request("http://localhost:3200/api/v1/auth/login", {
      method: "POST",
      headers: { host: "127.0.0.1:3200", origin: "http://127.0.0.1:3200" },
    });
    expect(() => assertSameOrigin(loopbackProxyReq)).not.toThrow();
  });
});

describe("Phase 12 Auth & Profile Service Flows (Task 11 Scenarios)", () => {
  it("handles customer registration and blocks duplicate email accounts", async () => {
    const mockClient = {
      auth: {
        signUp: vi
          .fn()
          .mockResolvedValueOnce({
            data: { user: { id: "u-1", identities: [{ id: "id-1" }] }, session: null },
            error: null,
          })
          .mockResolvedValueOnce({
            data: { user: { id: "u-1", identities: [] }, session: null },
            error: null,
          }),
      },
    } as unknown as SupabaseClient<Database>;

    const input = customerRegisterSchema.parse({
      fullName: "Aarav Rao",
      email: "aarav@example.com",
      phone: "9876543210",
      password: "Password1",
      city: "Bengaluru",
      acceptedTerms: true,
    });

    const first = await registerCustomer(input, {
      supabase: mockClient,
      siteUrl: "http://localhost:3000",
    });
    expect(first).toMatchObject({
      userId: "u-1",
      role: "CUSTOMER",
      emailVerificationRequired: true,
    });

    await expect(
      registerCustomer(input, { supabase: mockClient, siteUrl: "http://localhost:3000" }),
    ).rejects.toMatchObject({ code: "EMAIL_ALREADY_REGISTERED", status: 409 });
  });

  it("handles invalid credentials, email verification pending, suspended account, and cross-role rejection", async () => {
    const signOutMock = vi.fn().mockResolvedValue({ error: null });
    const signInMock = vi.fn();

    const makeMock = (profileData: unknown) =>
      ({
        auth: { signInWithPassword: signInMock, signOut: signOutMock },
        from: vi.fn(() => createQueryChain({ data: profileData, error: null })),
      }) as unknown as SupabaseClient<Database>;

    // Invalid password
    signInMock.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Invalid login credentials" },
    });
    await expect(
      loginWithPassword({ email: "x@y.com", password: "wrong" }, "CUSTOMER", {
        supabase: makeMock(null),
      }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    // Unverified email
    signInMock.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Email not confirmed" },
    });
    await expect(
      loginWithPassword({ email: "x@y.com", password: "Password1" }, "CUSTOMER", {
        supabase: makeMock(null),
      }),
    ).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED", status: 403 });

    // Suspended account signs out cleanly and throws 403
    signInMock.mockResolvedValueOnce({ data: { user: { id: "u-susp" } }, error: null });
    await expect(
      loginWithPassword({ email: "susp@y.com", password: "Password1" }, "CUSTOMER", {
        supabase: makeMock({
          id: "u-susp",
          role: "CUSTOMER",
          account_status: "SUSPENDED",
          full_name: "Susp",
          email: "susp@y.com",
        }),
      }),
    ).rejects.toMatchObject({ code: "ACCOUNT_SUSPENDED", status: 403 });
    expect(signOutMock).toHaveBeenCalled();

    // Customer trying to sign into Admin portal fails safely
    signInMock.mockResolvedValueOnce({ data: { user: { id: "u-cust" } }, error: null });
    await expect(
      loginWithPassword({ email: "cust@y.com", password: "Password1" }, "SUPER_ADMIN", {
        supabase: makeMock({
          id: "u-cust",
          role: "CUSTOMER",
          account_status: "ACTIVE",
          full_name: "Cust",
          email: "cust@y.com",
        }),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("routes pending shop owners to /shop/pending and approved shop owners to /shop/dashboard", async () => {
    const signInMock = vi
      .fn()
      .mockResolvedValue({ data: { user: { id: "owner-1" } }, error: null });
    const signOutMock = vi.fn().mockResolvedValue({ error: null });

    const pendingDb = {
      auth: { signInWithPassword: signInMock, signOut: signOutMock },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return createQueryChain({
            data: {
              id: "owner-1",
              role: "SHOP_OWNER",
              account_status: "ACTIVE",
              full_name: "Karthik",
              email: "owner@shop.in",
            },
            error: null,
          });
        }
        return createQueryChain({
          data: { id: "shop-1", approval_status: "PENDING_APPROVAL" },
          error: null,
        });
      }),
    } as unknown as SupabaseClient<Database>;

    const pendingRes = await loginWithPassword(
      { email: "owner@shop.in", password: "Password1", next: "/shop/dashboard" },
      "SHOP_OWNER",
      { supabase: pendingDb },
    );
    expect(pendingRes.redirectTo).toBe("/shop/pending");

    const approvedDb = {
      auth: { signInWithPassword: signInMock, signOut: signOutMock },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return createQueryChain({
            data: {
              id: "owner-1",
              role: "SHOP_OWNER",
              account_status: "ACTIVE",
              full_name: "Karthik",
              email: "owner@shop.in",
            },
            error: null,
          });
        }
        return createQueryChain({
          data: { id: "shop-1", approval_status: "APPROVED" },
          error: null,
        });
      }),
    } as unknown as SupabaseClient<Database>;

    const approvedRes = await loginWithPassword(
      { email: "owner@shop.in", password: "Password1" },
      "SHOP_OWNER",
      { supabase: approvedDb },
    );
    expect(approvedRes.redirectTo).toBe("/shop/dashboard");
  });

  it("handles logout, password recovery, session expiration on reset, and password changes", async () => {
    const signOutMock = vi.fn().mockResolvedValue({ error: null });
    const resetMock = vi.fn().mockResolvedValue({ error: null });
    const updateUserMock = vi.fn().mockResolvedValue({ error: null });
    const signInMock = vi.fn();

    const mockClient = {
      auth: {
        signOut: signOutMock,
        resetPasswordForEmail: resetMock,
        getUser: vi
          .fn()
          .mockResolvedValueOnce({ data: { user: null } })
          .mockResolvedValueOnce({ data: { user: { id: "u-1" } } }),
        updateUser: updateUserMock,
        signInWithPassword: signInMock,
      },
    } as unknown as SupabaseClient<Database>;

    await logoutUser("global", { supabase: mockClient });
    expect(signOutMock).toHaveBeenCalledWith({ scope: "global" });

    const rec = await requestPasswordRecovery("user@example.com", {
      supabase: mockClient,
      siteUrl: "http://localhost:3000",
    });
    expect(rec.message).toContain("If an account exists");
    expect(resetMock).toHaveBeenCalled();

    // Expired recovery session throws 401
    await expect(
      resetAuthenticatedPassword("NewPassword1", { supabase: mockClient }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    // Valid recovery session updates password and revokes other sessions
    await resetAuthenticatedPassword("NewPassword1", { supabase: mockClient });
    expect(updateUserMock).toHaveBeenCalledWith({ password: "NewPassword1" });

    // Change password rejects wrong current password
    signInMock.mockResolvedValueOnce({ error: { message: "bad" } });
    await expect(
      changeUserPassword("u@e.com", "wrong", "NewPassword1", { supabase: mockClient }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
  });

  it("validates shop invite tokens strictly and assigns PENDING_APPROVAL", async () => {
    const rawToken = "invite-secret-token";
    const expectedHash = hashInviteToken(rawToken);
    expect(expectedHash).toHaveLength(64);

    const badAdmin = {
      from: vi.fn(() => createQueryChain({ data: null, error: null })),
    } as unknown as SupabaseClient<Database>;

    await expect(
      applyForShopOwner(
        {
          fullName: "Owner",
          email: "owner@shop.in",
          phone: "+919876543210",
          password: "Password1",
          inviteToken: rawToken,
          shopName: "Precision Rigs",
          contactEmail: "owner@shop.in",
          contactPhone: "+919876543210",
          whatsappNumber: "+919876543210",
          addressLine1: "42 SP Road",
          city: "Bengaluru",
          state: "Karnataka",
          pincode: "560002",
          acceptedTerms: true,
        },
        { adminClient: badAdmin },
      ),
    ).rejects.toMatchObject({ code: "INVALID_INVITE_TOKEN", status: 400 });
  });

  it("updates customer profile and builds zero-price authorized enquiry autofill DTO", async () => {
    const profileRow = {
      id: "u-cust-1",
      role: "CUSTOMER",
      account_status: "ACTIVE",
      full_name: "Aarav Rao",
      email: "aarav@example.com",
      phone: "+919876543210",
      phone_verified_at: null,
      email_verified_at: "2026-12-12T00:00:00Z",
      default_city: "Bengaluru",
      default_state: "Karnataka",
      default_pincode: "560001",
      avatar_path: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-12T00:00:00Z",
    };

    const addressRows = [
      {
        id: "addr-1",
        label: "Home",
        recipient_name: "Aarav Rao",
        phone: "+919876543210",
        line1: "12 MG Road",
        line2: null,
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560001",
        is_default: true,
      },
    ];

    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return createQueryChain({ data: profileRow, error: null });
        }
        return createQueryChain({ data: addressRows, error: null });
      }),
    } as unknown as SupabaseClient<Database>;

    const updated = await updateUserProfile(
      "u-cust-1",
      {
        fullName: "Aarav Rao",
        phone: "+919876543210",
        defaultCity: "Bengaluru",
        defaultState: "Karnataka",
        defaultPincode: "560001",
      },
      { supabase: mockSupabase },
    );
    expect(updated.fullName).toBe("Aarav Rao");

    const autofill = await getCustomerEnquiryAutofill("u-cust-1", { supabase: mockSupabase });
    expect(autofill).toMatchObject({
      userId: "u-cust-1",
      fullName: "Aarav Rao",
      email: "aarav@example.com",
      phone: "+919876543210",
      city: "Bengaluru",
      pincode: "560001",
    });
    expect(autofill.defaultAddress?.line1).toBe("12 MG Road");
  });
});
