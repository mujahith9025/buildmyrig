import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  createInvitationSchema,
  shopLifecycleActionSchema,
  userRoleMutationSchema,
  userStatusMutationSchema,
} from "@/lib/validation/admin";
import {
  createShopInvitation,
  getAdminDashboardOverview,
  listShopInvitations,
  reviewShopApplication,
  updateUserAccountStatus,
  updateUserRole,
} from "@/services/admin.service";
import { applyForShopOwner, hashInviteToken } from "@/services/auth.service";
import type { Database } from "@/types/database.types";

const SUPER_ADMIN_ACTOR: AuthenticatedContext = {
  userId: "00000000-0000-4000-8000-000000000099",
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Platform Admin",
  shopId: null,
  shopApprovalStatus: null,
};

function makeChain(results: {
  single?: unknown;
  maybeSingle?: unknown;
  list?: unknown[];
  count?: number;
  error?: unknown;
}) {
  const chain: Record<string, unknown> = {};
  const returnChain = () => chain;
  chain.select = vi.fn(returnChain);
  chain.eq = vi.fn(returnChain);
  chain.neq = vi.fn(returnChain);
  chain.or = vi.fn(returnChain);
  chain.is = vi.fn(returnChain);
  chain.in = vi.fn(returnChain);
  chain.ilike = vi.fn(returnChain);
  chain.order = vi.fn(returnChain);
  chain.limit = vi.fn(() =>
    Promise.resolve({ data: results.list ?? [], error: results.error ?? null }),
  );
  chain.insert = vi.fn(returnChain);
  chain.update = vi.fn(returnChain);
  chain.upsert = vi.fn(() => Promise.resolve({ error: results.error ?? null }));
  chain.single = vi.fn(() =>
    Promise.resolve({ data: results.single ?? null, error: results.error ?? null }),
  );
  chain.maybeSingle = vi.fn(() =>
    Promise.resolve({ data: results.maybeSingle ?? null, error: results.error ?? null }),
  );
  // Support awaited head count queries directly
  chain.then = (resolve: (val: unknown) => void) =>
    resolve({
      data: results.list ?? [],
      count: results.count ?? 0,
      error: results.error ?? null,
    });
  return chain;
}

describe("Phase 13 Validation Schemas", () => {
  it("requires clear reasons for reject, request info, suspend, and user mutations", () => {
    expect(() => shopLifecycleActionSchema.parse({ action: "REJECT", reason: "no" })).toThrow();
    expect(() => shopLifecycleActionSchema.parse({ action: "SUSPEND", reason: "" })).toThrow();
    expect(shopLifecycleActionSchema.parse({ action: "APPROVE" }).action).toBe("APPROVE");
    expect(() => userStatusMutationSchema.parse({ action: "SUSPEND", reason: "bad" })).toThrow();
    expect(() => userRoleMutationSchema.parse({ role: "SHOP_OWNER", reason: "ok" })).toThrow();
    expect(
      createInvitationSchema.parse({ targetEmail: "Shop@Example.com", expiresInDays: "14" }),
    ).toMatchObject({ targetEmail: "shop@example.com", expiresInDays: 14 });
  });
});

describe("Phase 13 Shop Invitations, Duplicate Applications & Lifecycle", () => {
  it("creates SHA-256 hashed invitations with honest non-emailed delivery note and marks expired invitations", async () => {
    const auditInsert = vi.fn().mockResolvedValue({ error: null });
    const notifInsert = vi.fn().mockResolvedValue({ error: null });
    const createdInvitation = {
      id: "inv-1",
      invitation_type: "NEW_SHOP",
      shop_id: null,
      target_email: "partner@shop.in",
      intended_shop_name: "Silicon Rig",
      member_role: "OWNER",
      token_hash: "hashed",
      status: "PENDING",
      invited_by_user_id: SUPER_ADMIN_ACTOR.userId,
      expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
      accepted_at: null,
      created_at: new Date().toISOString(),
    };

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === "shop_invitations") {
          const c = makeChain({
            maybeSingle: null,
            single: createdInvitation,
            list: [
              createdInvitation,
              {
                ...createdInvitation,
                id: "inv-expired",
                status: "PENDING",
                expires_at: new Date(Date.now() - 86400_000).toISOString(),
              },
            ],
          });
          return c;
        }
        if (table === "audit_logs") return { insert: auditInsert };
        if (table === "notifications") return { insert: notifInsert };
        return makeChain({});
      }),
    } as unknown as SupabaseClient<Database>;

    const result = await createShopInvitation(
      SUPER_ADMIN_ACTOR,
      { targetEmail: "partner@shop.in", intendedShopName: "Silicon Rig", expiresInDays: 7 },
      { adminClient: mockAdmin, siteUrl: "http://localhost:3000" },
    );

    expect(result.invitationUrl).toMatch(/^http:\/\/localhost:3000\/shop\/apply\?invite=.+/);
    expect(result.emailSent).toBe(false);
    expect(result.deliveryNote).toContain("Email delivery provider not configured");
    expect(auditInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "SHOP_INVITED", entity_id: "inv-1" }),
    );
    expect(notifInsert).toHaveBeenCalled();

    const listed = await listShopInvitations({ adminClient: mockAdmin });
    expect(listed.find((i) => i.id === "inv-expired")?.status).toBe("EXPIRED");
  });

  it("prevents duplicate shop applications sharing WhatsApp or contact email", async () => {
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === "shops") {
          return makeChain({
            maybeSingle: { id: "existing-shop", approval_status: "PENDING_APPROVAL" },
          });
        }
        return makeChain({});
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      applyForShopOwner(
        {
          fullName: "Owner Two",
          email: "two@shop.in",
          phone: "+919876543210",
          password: "Password1",
          shopName: "Duplicate Shop",
          contactEmail: "dup@shop.in",
          contactPhone: "+919876543210",
          whatsappNumber: "+919876543210",
          addressLine1: "10 Main Rd",
          city: "Bengaluru",
          state: "Karnataka",
          pincode: "560001",
          acceptedTerms: true,
        },
        { adminClient: mockAdmin },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("associates invited owner with pre-created shop_id cleanly when invite links an existing shop", async () => {
    const rawToken = "linked-invite-token";
    const mockAdmin = {
      auth: {
        admin: {
          createUser: vi.fn().mockResolvedValue({
            data: { user: { id: "new-owner-uuid" } },
            error: null,
          }),
        },
      },
      from: vi.fn((table: string) => {
        if (table === "shop_invitations") {
          return makeChain({
            maybeSingle: {
              id: "inv-linked",
              shop_id: "precreated-shop-id",
              invitation_type: "NEW_SHOP",
              target_email: "owner@pre.in",
              status: "PENDING",
              token_hash: hashInviteToken(rawToken),
              expires_at: new Date(Date.now() + 86400_000).toISOString(),
            },
          });
        }
        if (table === "shops") {
          return makeChain({
            single: {
              id: "precreated-shop-id",
              slug: "precreated-shop",
              approval_status: "PENDING_APPROVAL",
            },
          });
        }
        return makeChain({});
      }),
    } as unknown as SupabaseClient<Database>;

    const res = await applyForShopOwner(
      {
        fullName: "New Owner",
        email: "owner@pre.in",
        phone: "+919876543211",
        password: "Password1",
        inviteToken: rawToken,
        shopName: "Precreated Hardware",
        contactEmail: "owner@pre.in",
        contactPhone: "+919876543211",
        whatsappNumber: "+919876543211",
        addressLine1: "55 Tech Park",
        city: "Chennai",
        state: "Tamil Nadu",
        pincode: "600001",
        acceptedTerms: true,
      },
      { adminClient: mockAdmin },
    );

    expect(res.shopId).toBe("precreated-shop-id");
    expect(res.approvalStatus).toBe("PENDING_APPROVAL");
  });

  it("executes approve, reject, request info, suspend, and reactivate lifecycle actions with audit logs and notifications", async () => {
    const auditInsert = vi.fn().mockResolvedValue({ error: null });
    const notifInsert = vi.fn().mockResolvedValue({ error: null });

    const baseShop = {
      id: "shop-100",
      owner_user_id: "owner-100",
      slug: "apex-rigs",
      name: "Apex Rigs",
      contact_email: "apex@rigs.in",
      contact_phone: "+919876543210",
      whatsapp_number: "+919876543210",
      address_line1: "22 SP Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560002",
      approval_status: "PENDING_APPROVAL" as const,
      is_active: false,
      rejection_reason: null,
      suspension_reason: null,
    };

    const makeShopMock = (
      currentStatus: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "SUSPENDED",
      expectedNextStatus: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "SUSPENDED",
    ) => {
      let shopCallCount = 0;
      return {
        from: vi.fn((table: string) => {
          if (table === "shops") {
            shopCallCount += 1;
            const statusToReturn = shopCallCount === 1 ? currentStatus : expectedNextStatus;
            return makeChain({
              single: {
                ...baseShop,
                approval_status: statusToReturn,
              },
            });
          }
          if (table === "profiles") {
            return makeChain({
              maybeSingle: {
                id: "owner-100",
                account_status: "ACTIVE",
                full_name: "Owner",
                email: "apex@rigs.in",
              },
            });
          }
          if (table === "shop_members") return makeChain({ maybeSingle: { id: "mem-1" } });
          if (table === "audit_logs") return { insert: auditInsert };
          if (table === "notifications") return { insert: notifInsert };
          return makeChain({});
        }),
      } as unknown as SupabaseClient<Database>;
    };

    const infoOut = await reviewShopApplication(
      SUPER_ADMIN_ACTOR,
      "shop-100",
      { action: "REQUEST_INFO", reason: "Please attach GST certificate scan." },
      { adminClient: makeShopMock("PENDING_APPROVAL", "PENDING_APPROVAL") },
    );
    expect(infoOut.shop.approval_status).toBe("PENDING_APPROVAL");
    expect(auditInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "SHOP_INFO_REQUESTED" }),
    );

    const rejectOut = await reviewShopApplication(
      SUPER_ADMIN_ACTOR,
      "shop-100",
      { action: "REJECT", reason: "Address could not be verified." },
      { adminClient: makeShopMock("PENDING_APPROVAL", "REJECTED") },
    );
    expect(rejectOut.shop.approval_status).toBe("REJECTED");
    expect(auditInsert).toHaveBeenCalledWith(expect.objectContaining({ action: "SHOP_REJECTED" }));

    const approveOut = await reviewShopApplication(
      SUPER_ADMIN_ACTOR,
      "shop-100",
      { action: "APPROVE" },
      { adminClient: makeShopMock("PENDING_APPROVAL", "APPROVED") },
    );
    expect(approveOut.shop.approval_status).toBe("APPROVED");
    expect(auditInsert).toHaveBeenCalledWith(expect.objectContaining({ action: "SHOP_APPROVED" }));

    const suspendOut = await reviewShopApplication(
      SUPER_ADMIN_ACTOR,
      "shop-100",
      { action: "SUSPEND", reason: "Policy audit pending verification" },
      { adminClient: makeShopMock("APPROVED", "SUSPENDED") },
    );
    expect(suspendOut.shop.approval_status).toBe("SUSPENDED");
    expect(auditInsert).toHaveBeenCalledWith(expect.objectContaining({ action: "SHOP_SUSPENDED" }));

    const reactivateOut = await reviewShopApplication(
      SUPER_ADMIN_ACTOR,
      "shop-100",
      { action: "REACTIVATE", reason: "Verification resolved" },
      { adminClient: makeShopMock("SUSPENDED", "APPROVED") },
    );
    expect(reactivateOut.shop.approval_status).toBe("APPROVED");
    expect(auditInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "SHOP_REACTIVATED" }),
    );
  });
});

describe("Phase 13 User Management, Last-Admin Guard & Dashboard Counts", () => {
  it("blocks self-suspension, last-admin demotion, and suspends target users with session revocation", async () => {
    await expect(
      updateUserAccountStatus(
        SUPER_ADMIN_ACTOR,
        SUPER_ADMIN_ACTOR.userId,
        { action: "SUSPEND", reason: "Self test" },
        { adminClient: {} as SupabaseClient<Database> },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const lastAdminDb = {
      from: vi.fn(() =>
        makeChain({
          single: { id: "other-admin", role: "SUPER_ADMIN", account_status: "ACTIVE" },
          count: 0,
        }),
      ),
    } as unknown as SupabaseClient<Database>;

    await expect(
      updateUserRole(
        SUPER_ADMIN_ACTOR,
        "other-admin",
        { role: "CUSTOMER", reason: "Demote last admin" },
        { adminClient: lastAdminDb },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const signOutGlobal = vi.fn().mockResolvedValue({});
    const auditInsert = vi.fn().mockResolvedValue({ error: null });
    const targetDb = {
      auth: { admin: { signOut: signOutGlobal } },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return makeChain({
            single: { id: "cust-5", role: "CUSTOMER", account_status: "SUSPENDED" },
          });
        }
        if (table === "audit_logs") return { insert: auditInsert };
        return makeChain({});
      }),
    } as unknown as SupabaseClient<Database>;

    const suspended = await updateUserAccountStatus(
      SUPER_ADMIN_ACTOR,
      "cust-5",
      { action: "SUSPEND", reason: "Abusive duplicate accounts" },
      { adminClient: targetDb },
    );
    expect(suspended.account_status).toBe("SUSPENDED");
    expect(signOutGlobal).toHaveBeenCalledWith("cust-5", "global");
    expect(auditInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "USER_SUSPENDED", entity_id: "cust-5" }),
    );
  });

  it("queries real dashboard overview counts and reports uninitialized later-phase modules honestly", async () => {
    const dashboardDb = {
      from: vi.fn((table: string) => {
        if (table === "components" || table === "enquiries") {
          return makeChain({ error: { code: "42P01", message: "relation does not exist" } });
        }
        if (table === "profiles") return makeChain({ count: 14 });
        if (table === "shops") return makeChain({ count: 3 });
        if (table === "shop_invitations") return makeChain({ count: 2 });
        return makeChain({ list: [] });
      }),
    } as unknown as SupabaseClient<Database>;

    const overview = await getAdminDashboardOverview({ adminClient: dashboardDb });
    expect(overview.counts.totalCustomers).toBe(14);
    expect(overview.counts.totalShops).toBe(3);
    expect(overview.counts.pendingInvitations).toBe(2);
    expect(overview.optionalModules.components.available).toBe(false);
    expect(overview.optionalModules.components.count).toBeNull();
    expect(overview.optionalModules.enquiries.available).toBe(false);
    expect(overview.optionalModules.enquiries.count).toBeNull();
  });
});
