import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  buildShopMediaObjectPath,
  isOwnedShopStoragePath,
  validateShopMediaUpload,
} from "@/lib/storage/shop-media";
import { assertNoShopRestrictedKeys, shopProfileUpdateSchema } from "@/lib/validation/shop";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { getPublicShopBySlug, listPublicApprovedShops } from "@/services/public-shop.service";
import { uploadShopMediaAsset } from "@/services/shop-storage.service";
import {
  addShopMemberByEmail,
  getOwnShopProfile,
  listShopMembers,
  removeShopMember,
  toggleShopOperationalStatus,
  updateOwnShopProfile,
  updateShopMember,
} from "@/services/shop.service";
import type { Database } from "@/types/database.types";

const SHOP_A_OWNER: AuthenticatedContext = {
  userId: "owner-a-uuid",
  email: "ownerA@shopA.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Owner A",
  shopId: "shop-a-uuid",
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_A_MANAGER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "manager-a-uuid",
  email: "manager@shopA.in",
  shopMemberRole: "MANAGER",
};

const SHOP_A_STAFF: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "staff-a-uuid",
  email: "staff@shopA.in",
  shopMemberRole: "STAFF",
};

const SUSPENDED_SHOP_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  shopApprovalStatus: "SUSPENDED",
};

const CUSTOMER_USER: AuthenticatedContext = {
  userId: "cust-uuid",
  email: "customer@example.com",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Customer User",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

function createChain(opts: {
  single?: unknown;
  maybeSingle?: unknown;
  list?: unknown[];
  count?: number;
}) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = vi.fn(self);
  chain.eq = vi.fn(self);
  chain.neq = vi.fn(self);
  chain.is = vi.fn(self);
  chain.in = vi.fn(self);
  chain.order = vi.fn(self);
  chain.insert = vi.fn(self);
  chain.update = vi.fn(self);
  chain.upsert = vi.fn(() => Promise.resolve({ error: null }));
  chain.single = vi.fn(() => Promise.resolve({ data: opts.single ?? null, error: null }));
  chain.maybeSingle = vi.fn(() => Promise.resolve({ data: opts.maybeSingle ?? null, error: null }));
  chain.then = (resolve: (v: unknown) => void) =>
    resolve({ data: opts.list ?? [], count: opts.count ?? 0, error: null });
  return chain;
}

const VALID_PROFILE_INPUT = shopProfileUpdateSchema.parse({
  name: "Apex Custom Rigs",
  description: "Trusted local workstation builders",
  contactEmail: "hello@apexrigs.in",
  contactPhone: "9876543210",
  whatsappNumber: "9876543210",
  addressLine1: "42 SP Road",
  city: "Bengaluru",
  state: "Karnataka",
  pincode: "560002",
  serviceAreas: ["Bengaluru"],
  fulfillmentModes: ["LOCAL_PICKUP"],
  businessHours: { mon: { open: "10:00", close: "20:00", closed: false } },
});

describe("Phase 14 Multi-Vendor Isolation & Governance Security (Task 9)", () => {
  it("blocks shop owner attempts to alter ownership, slug, or approval fields", () => {
    expect(() =>
      assertNoShopRestrictedKeys({ name: "My Shop", owner_user_id: "other-user" }),
    ).toThrow(AppError);
    expect(() =>
      assertNoShopRestrictedKeys({ name: "My Shop", approvalStatus: "APPROVED" }),
    ).toThrow(AppError);
    expect(() => assertNoShopRestrictedKeys({ name: "My Shop", shopId: "shop-b-uuid" })).toThrow(
      AppError,
    );
    expect(() => assertNoShopRestrictedKeys({ name: "My Shop", slug: "hijacked-slug" })).toThrow(
      AppError,
    );
  });

  it("masks Shop B member UUIDs with 404 NOT_FOUND when Shop A attempts cross-shop mutations", async () => {
    const adminMock = {
      from: vi.fn((table: string) => {
        if (table === "shops") {
          return createChain({ single: { owner_user_id: SHOP_A_OWNER.userId } });
        }
        // shop_members lookup scoped by .eq("shop_id", SHOP_A_OWNER.shopId) yields null for Shop B UUID
        return createChain({ maybeSingle: null });
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      updateShopMember(
        SHOP_A_OWNER,
        "00000000-0000-4000-8000-0000000000bb",
        { memberRole: "MANAGER" },
        { supabase: adminMock, adminClient: adminMock },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      removeShopMember(SHOP_A_OWNER, "00000000-0000-4000-8000-0000000000bb", {
        supabase: adminMock,
        adminClient: adminMock,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("denies all operational actions when a shop is suspended or unapproved", async () => {
    const dummy = {} as SupabaseClient<Database>;

    await expect(
      getOwnShopProfile(SUSPENDED_SHOP_OWNER, { supabase: dummy, adminClient: dummy }),
    ).rejects.toMatchObject({ code: "SHOP_NOT_APPROVED", status: 403 });

    await expect(
      updateOwnShopProfile(SUSPENDED_SHOP_OWNER, VALID_PROFILE_INPUT, {
        supabase: dummy,
        adminClient: dummy,
      }),
    ).rejects.toMatchObject({ code: "SHOP_NOT_APPROVED", status: 403 });

    await expect(
      toggleShopOperationalStatus(SUSPENDED_SHOP_OWNER, true, {
        supabase: dummy,
        adminClient: dummy,
      }),
    ).rejects.toMatchObject({ code: "SHOP_NOT_APPROVED", status: 403 });

    await expect(
      addShopMemberByEmail(
        SUSPENDED_SHOP_OWNER,
        { email: "staff@shop.in", memberRole: "STAFF" },
        { supabase: dummy, adminClient: dummy },
      ),
    ).rejects.toMatchObject({ code: "SHOP_NOT_APPROVED", status: 403 });
  });

  it("enforces granular shop membership privileges (OWNER vs MANAGER vs STAFF) and rejects CUSTOMER access", async () => {
    const dummy = {} as SupabaseClient<Database>;

    // STAFF cannot edit profile, upload storage, toggle status, or manage team members
    await expect(
      updateOwnShopProfile(SHOP_A_STAFF, VALID_PROFILE_INPUT, {
        supabase: dummy,
        adminClient: dummy,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      uploadShopMediaAsset(
        SHOP_A_STAFF,
        { assetType: "logo", declaredMime: "image/png", bytes: new Uint8Array(16) },
        { adminClient: dummy },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    // MANAGER can pass SHOP_PROFILE_EDIT assertion, but is DENIED SHOP_STATUS_TOGGLE & SHOP_MEMBERS_MANAGE
    expect(() => assertShopPermission(SHOP_A_MANAGER, "SHOP_PROFILE_EDIT")).not.toThrow();
    await expect(
      toggleShopOperationalStatus(SHOP_A_MANAGER, false, {
        supabase: dummy,
        adminClient: dummy,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      addShopMemberByEmail(
        SHOP_A_MANAGER,
        { email: "new@shop.in", memberRole: "STAFF" },
        { supabase: dummy, adminClient: dummy },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    // CUSTOMER is blocked from all private shop endpoints/services
    await expect(
      getOwnShopProfile(CUSTOMER_USER, { supabase: dummy, adminClient: dummy }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      listShopMembers(CUSTOMER_USER, { supabase: dummy, adminClient: dummy }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("validates image magic bytes strictly, blocks spoofed files, and isolates storage deletion per shopId", async () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const spoofedHtml = new TextEncoder().encode("<svg onload=alert(1)>");

    expect(
      validateShopMediaUpload({
        assetType: "logo",
        declaredMime: "image/png",
        bytes: validPng,
      }).format,
    ).toBe("png");

    expect(() =>
      validateShopMediaUpload({
        assetType: "logo",
        declaredMime: "image/png",
        bytes: spoofedHtml,
      }),
    ).toThrow(AppError);

    expect(isOwnedShopStoragePath("shop-a-uuid", "shop-a-uuid/logo-1.png")).toBe(true);
    expect(isOwnedShopStoragePath("shop-a-uuid", "shop-b-uuid/logo-1.png")).toBe(false);
    expect(isOwnedShopStoragePath("shop-a-uuid", "../shop-b-uuid/logo-1.png")).toBe(false);

    const path = buildShopMediaObjectPath("shop-a-uuid", "banner", "webp");
    expect(path.startsWith("shop-a-uuid/banner-")).toBe(true);

    const removeMock = vi.fn().mockResolvedValue({});
    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === "shops") {
          return createChain({
            single: { logo_path: "shop-b-uuid/old-foreign-logo.png", banner_path: null },
          });
        }
        return createChain({});
      }),
      storage: {
        from: vi.fn(() => ({ upload: uploadMock, remove: removeMock })),
      },
    } as unknown as SupabaseClient<Database>;

    const uploaded = await uploadShopMediaAsset(
      SHOP_A_OWNER,
      { assetType: "logo", declaredMime: "image/png", bytes: validPng },
      { adminClient: mockAdmin },
    );

    expect(uploaded.objectPath.startsWith("shop-a-uuid/logo-")).toBe(true);
    // Must never attempt deleting a path belonging to Shop B
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("hides unapproved/suspended/inactive shops from public views and strips private fields and prices", async () => {
    const approvedRow = {
      id: "shop-pub-1",
      slug: "apex-rigs",
      name: "Apex Rigs",
      description: "Custom workstation shop",
      logo_path: "shop-pub-1/logo.png",
      banner_path: null,
      contact_email: "hello@apexrigs.in",
      contact_phone: "+919876543210",
      whatsapp_number: "+919876543210",
      address_line1: "42 SP Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560002",
      latitude: null,
      longitude: null,
      service_areas: ["Bengaluru"],
      fulfillment_modes: ["LOCAL_PICKUP"],
      business_hours: {},
      whatsapp_greeting: null,
    };

    const queryChain = createChain({ list: [approvedRow], maybeSingle: approvedRow });
    const mockPublicClient = {
      from: vi.fn(() => queryChain),
    } as unknown as SupabaseClient<Database>;

    const listResult = await listPublicApprovedShops({}, { supabase: mockPublicClient });
    expect(queryChain.eq).toHaveBeenCalledWith("approval_status", "APPROVED");
    expect(queryChain.eq).toHaveBeenCalledWith("is_active", true);
    expect(listResult.shops).toHaveLength(1);
    expect(findForbiddenCommercialKeys(listResult.shops)).toEqual([]);

    const detail = await getPublicShopBySlug("apex-rigs", { supabase: mockPublicClient });
    expect(detail?.whatsappLink).toContain("https://wa.me/919876543210");
    expect(findForbiddenCommercialKeys(detail)).toEqual([]);
    expect((detail as unknown as Record<string, unknown>)?.owner_user_id).toBeUndefined();
    expect((detail as unknown as Record<string, unknown>)?.gst_or_reg_no).toBeUndefined();

    // Unapproved / non-existent shop returns null (mapped to 404)
    const emptyChain = createChain({ maybeSingle: null });
    const emptyClient = { from: vi.fn(() => emptyChain) } as unknown as SupabaseClient<Database>;
    expect(await getPublicShopBySlug("unapproved-shop", { supabase: emptyClient })).toBeNull();
  });
});
