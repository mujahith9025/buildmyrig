import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/api/errors";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  SEEDED_CATEGORY_SLUGS,
  assessCompatibilityReadiness,
  assertNoPriceSearchParams,
  categoryCreateSchema,
  componentUpsertSchema,
  validateSpecsForCategory,
} from "@/lib/validation/catalogue";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import {
  createOrProposeComponent,
  listPublicCatalogueComponents,
  reviewComponentStatus,
  uploadComponentImage,
} from "@/services/catalogue.service";
import {
  createCategory,
  deleteOrDeactivateCategory,
  updateCategory,
} from "@/services/category.service";
import type { Database } from "@/types/database.types";

const ADMIN_ACTOR: AuthenticatedContext = {
  userId: "00000000-0000-4000-8000-000000000099",
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Platform Admin",
  shopId: null,
  shopApprovalStatus: null,
};

const SHOP_PROPOSER: AuthenticatedContext = {
  userId: "00000000-0000-4000-8000-000000000055",
  email: "owner@shop.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Shop Owner",
  shopId: "00000000-0000-4000-8000-0000000000aa",
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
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
  chain.is = vi.fn(self);
  chain.or = vi.fn(self);
  chain.in = vi.fn(self);
  chain.ilike = vi.fn(self);
  chain.order = vi.fn(self);
  chain.range = vi.fn(() =>
    Promise.resolve({ data: opts.list ?? [], count: opts.count ?? 0, error: null }),
  );
  chain.insert = vi.fn(self);
  chain.update = vi.fn(self);
  chain.delete = vi.fn(self);
  chain.single = vi.fn(() => Promise.resolve({ data: opts.single ?? null, error: null }));
  chain.maybeSingle = vi.fn(() => Promise.resolve({ data: opts.maybeSingle ?? null, error: null }));
  chain.then = (resolve: (v: unknown) => void) =>
    resolve({ data: opts.list ?? [], count: opts.count ?? 0, error: null });
  return chain;
}

describe("Phase 15 Category Management & Specification Validation", () => {
  it("defines all 19 required categories and blocks deleting categories with dependent components", async () => {
    expect(SEEDED_CATEGORY_SLUGS).toHaveLength(19);
    expect(SEEDED_CATEGORY_SLUGS).toContain("wifi-adapter");
    expect(SEEDED_CATEGORY_SLUGS).toContain("bluetooth-adapter");

    const catRow = {
      id: "00000000-0000-4000-8000-000000000010",
      slug: "capture-card",
      name: "Capture Card",
      description: "PCIe & USB capture devices",
      image_path: null,
      icon_key: "video",
      display_order: 20,
      is_required_in_build: false,
      allow_multiple: false,
      max_quantity: 1,
      spec_schema: {},
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const adminMock = {
      from: vi.fn((table: string) => {
        if (table === "component_categories") {
          return createChain({ maybeSingle: null, single: catRow });
        }
        if (table === "components") {
          return createChain({ count: 3 });
        }
        return createChain({});
      }),
    } as unknown as SupabaseClient<Database>;

    const input = categoryCreateSchema.parse({
      slug: "capture-card",
      name: "Capture Card",
      displayOrder: 20,
    });

    const created = await createCategory(ADMIN_ACTOR, input, { adminClient: adminMock });
    expect(created.slug).toBe("capture-card");

    const updated = await updateCategory(
      ADMIN_ACTOR,
      catRow.id,
      { name: "Streaming Capture Card" },
      { adminClient: adminMock },
    );
    expect(updated.name).toBe("Capture Card");

    await expect(
      deleteOrDeactivateCategory(ADMIN_ACTOR, catRow.id, { adminClient: adminMock }),
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("validates structured category specs, detects missing compatibility attributes, and rejects commercial price inputs", () => {
    const validCpuSpecs = validateSpecsForCategory("processor", {
      cores: 8,
      threads: 16,
      baseClockGhz: 4.2,
      boostClockGhz: 5.0,
      supportedRamTypes: ["DDR5"],
    });
    expect(validCpuSpecs.cores).toBe(8);

    // Invalid spec raises 400 VALIDATION_ERROR
    expect(() =>
      validateSpecsForCategory("processor", {
        cores: -2,
        threads: 4,
        supportedRamTypes: [],
      }),
    ).toThrow(AppError);

    // Missing compatibility attributes detected explicitly
    const incompleteGpu = assessCompatibilityReadiness(
      "gpu",
      { tdpWatts: 220, lengthMm: null },
      { chipset: "RTX 4070 Super", vramGb: 12, powerConnectors: ["16-pin"] },
    );
    expect(incompleteGpu.ready).toBe(false);
    expect(incompleteGpu.missingAttributes).toContain("lengthMm");

    // Price injection in specs rejected cleanly
    expect(() =>
      validateSpecsForCategory("ram", {
        capacityPerStickGb: 16,
        sticksInKit: 2,
        totalCapacityGb: 32,
        frequencyMhz: 6000,
        purchasePrice: 9500,
      }),
    ).toThrow(AppError);

    // Price query params rejected on customer endpoints (AUTHZ-12)
    expect(() => assertNoPriceSearchParams(new URLSearchParams("minPrice=5000"))).toThrow(AppError);
    expect(() => assertNoPriceSearchParams(new URLSearchParams("sort=price_asc"))).toThrow(
      AppError,
    );
    expect(() =>
      assertNoPriceSearchParams(new URLSearchParams("category=processor&socket=AM5")),
    ).not.toThrow();
  });
});

describe("Phase 15 Component CRUD, Approvals, Images & Public Search", () => {
  it("keeps shop component proposals in PENDING_APPROVAL and enforces compatibility completeness on approval", async () => {
    const cpuCategory = {
      id: "00000000-0000-4000-8000-000000000001",
      slug: "processor",
      name: "Processor",
      is_active: true,
    };
    const proposedComponent = {
      id: "00000000-0000-4000-8000-000000000501",
      category_id: cpuCategory.id,
      slug: "amd-ryzen-7-7800x3d",
      sku_code: "100-100000910WOF",
      brand: "AMD",
      model_name: "Ryzen 7 7800X3D",
      short_spec_summary: "8C/16T AM5 120W",
      description: null,
      warranty_text: null,
      socket: null, // missing on purpose to verify approval readiness guard
      ddr_generation: null,
      form_factor: null,
      tdp_watts: 120,
      peak_watts: null,
      wattage_rating: null,
      has_igpu: true,
      length_mm: null,
      height_mm: null,
      specs: { cores: 8, threads: 16, supportedRamTypes: ["DDR5"] },
      approval_status: "PENDING_APPROVAL",
      rejection_reason: null,
      submitted_by_shop_id: SHOP_PROPOSER.shopId,
      is_active: false,
      deleted_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === "component_categories") {
          return createChain({ single: cpuCategory, maybeSingle: cpuCategory });
        }
        if (table === "components") {
          return createChain({ maybeSingle: null, single: proposedComponent });
        }
        if (table === "component_images") {
          return createChain({ list: [] });
        }
        return createChain({});
      }),
    } as unknown as SupabaseClient<Database>;

    const input = componentUpsertSchema.parse({
      categoryId: cpuCategory.id,
      slug: "amd-ryzen-7-7800x3d",
      skuCode: "100-100000910WOF",
      brand: "AMD",
      modelName: "Ryzen 7 7800X3D",
      tdpWatts: 120,
      hasIgpu: true,
      specs: { cores: 8, threads: 16, supportedRamTypes: ["DDR5"] },
      isActive: true,
    });

    const proposed = await createOrProposeComponent(
      SHOP_PROPOSER,
      input,
      { isShopProposal: true },
      { adminClient: mockAdmin },
    );
    expect(proposed.approval_status).toBe("PENDING_APPROVAL");
    expect(proposed.is_active).toBe(false);

    // Approving without `socket` fails validation guard cleanly
    await expect(
      reviewComponentStatus(
        ADMIN_ACTOR,
        proposedComponent.id,
        { action: "APPROVE" },
        { adminClient: mockAdmin },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("uploads valid PNG component images, rejects spoofed binaries, and strips commercial keys from paginated public search", async () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const spoofedBytes = new TextEncoder().encode("<script>alert(1)</script>");

    const cpuCategory = {
      id: "00000000-0000-4000-8000-000000000001",
      slug: "processor",
      name: "Processor",
      is_active: true,
    };
    const approvedCpu = {
      id: "comp-1",
      category_id: cpuCategory.id,
      slug: "amd-ryzen-7-7800x3d",
      sku_code: "100-100000910WOF",
      brand: "AMD",
      model_name: "Ryzen 7 7800X3D",
      short_spec_summary: "8C/16T AM5",
      description: null,
      warranty_text: null,
      socket: "AM5",
      ddr_generation: null,
      form_factor: null,
      tdp_watts: 120,
      peak_watts: 162,
      wattage_rating: null,
      has_igpu: true,
      length_mm: null,
      height_mm: null,
      specs: { cores: 8, threads: 16, supportedRamTypes: ["DDR5"] },
      approval_status: "APPROVED",
      rejection_reason: null,
      submitted_by_shop_id: null,
      is_active: true,
      deleted_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const mockDb = {
      from: vi.fn((table: string) => {
        if (table === "component_categories") {
          return createChain({ list: [cpuCategory], maybeSingle: cpuCategory });
        }
        if (table === "components") {
          return createChain({ list: [approvedCpu], count: 1, single: approvedCpu });
        }
        if (table === "component_images") {
          return createChain({
            list: [
              {
                id: "img-1",
                component_id: "comp-1",
                storage_path: "components/comp-1/pic.png",
                alt_text: "AMD CPU",
                display_order: 0,
                is_primary: true,
                width: null,
                height: null,
                created_at: new Date().toISOString(),
              },
            ],
          });
        }
        return createChain({});
      }),
      storage: {
        from: vi.fn(() => ({ upload: uploadMock })),
      },
    } as unknown as SupabaseClient<Database>;

    await expect(
      uploadComponentImage(
        ADMIN_ACTOR,
        "comp-1",
        { declaredMime: "image/png", bytes: spoofedBytes },
        { adminClient: mockDb },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

    const images = await uploadComponentImage(
      ADMIN_ACTOR,
      "comp-1",
      { declaredMime: "image/png", bytes: validPng, isPrimary: true },
      { adminClient: mockDb },
    );
    expect(uploadMock).toHaveBeenCalled();
    expect(images).toHaveLength(1);

    const searchRes = await listPublicCatalogueComponents(
      { category: "processor", q: "7800X3D", page: 1, pageSize: 18 },
      { supabase: mockDb },
    );
    expect(searchRes.items).toHaveLength(1);
    expect(searchRes.items[0]?.compatibilityReadiness.ready).toBe(true);
    expect(findForbiddenCommercialKeys(searchRes)).toEqual([]);
  });
});
