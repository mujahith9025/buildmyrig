import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { saveBuildRequestSchema } from "@/lib/validation/builder";
import { createEnquiryRequestSchema } from "@/lib/validation/enquiry";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import {
  assertNoClientWhatsAppSpoofFields,
  whatsappActionRequestSchema,
} from "@/lib/validation/whatsapp";
import {
  buildWhatsAppClickToChatUrl,
  generateEnquiryWhatsAppMessage,
  validateAndNormalizeShopWhatsApp,
} from "@/lib/whatsapp/message-builder";
import { saveCustomerBuild } from "@/services/builder.service";
import { createCustomerEnquiry } from "@/services/enquiry.service";
import { getEnquiryWhatsAppHandoff, recordEnquiryWhatsAppEvent } from "@/services/whatsapp.service";
import type { Database } from "@/types/database.types";

const SHOP_ACTIVE_ID = "11111111-1111-4111-8111-111111111101";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CUST_B_ID = "bbbb2222-2222-4222-8222-222222222222";

const CUST_A: AuthenticatedContext = {
  userId: CUST_A_ID,
  email: "aarav@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Aarav Verma",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

const CUST_B: AuthenticatedContext = {
  ...CUST_A,
  userId: CUST_B_ID,
  email: "other@buildmyrig.in",
  fullName: "Customer B",
};

const SHOP_OWNER_USER: AuthenticatedContext = {
  ...CUST_A,
  role: "SHOP_OWNER",
  shopId: SHOP_ACTIVE_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const CAT_CPU = "22222222-2222-4222-8222-222222222201";
const CAT_MOBO = "22222222-2222-4222-8222-222222222202";
const CAT_RAM = "22222222-2222-4222-8222-222222222203";
const CAT_SSD = "22222222-2222-4222-8222-222222222204";
const CAT_PSU = "22222222-2222-4222-8222-222222222205";
const CAT_CASE = "22222222-2222-4222-8222-222222222206";

const COMP_CPU = "33333333-3333-4333-8333-333333333301";
const COMP_MOBO = "33333333-3333-4333-8333-333333333302";
const COMP_RAM = "33333333-3333-4333-8333-333333333303";
const COMP_SSD = "33333333-3333-4333-8333-333333333304";
const COMP_PSU = "33333333-3333-4333-8333-333333333305";
const COMP_CASE = "33333333-3333-4333-8333-333333333306";

interface MockDbState {
  profiles: Array<Record<string, unknown>>;
  customer_addresses: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  pc_build_items: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_items: Array<Record<string, unknown>>;
  enquiry_status_history: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase24Supabase(state: MockDbState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof MockDbState) {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;

    const execute = async () => {
      const rows = state[table];
      const now = new Date().toISOString();

      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const created = items.map((item) => ({
          id: `99999999-9999-4999-8999-${String(++seq).padStart(12, "0")}`,
          deleted_at: null,
          created_at: now,
          updated_at: now,
          ...(item as Record<string, unknown>),
        }));
        rows.push(...created);
        return { data: created, error: null };
      }

      if (op === "update" && payload) {
        const updated: Array<Record<string, unknown>> = [];
        for (let i = 0; i < rows.length; i += 1) {
          const cur = rows[i];
          if (cur && filters.every((fn) => fn(cur))) {
            const next = { ...cur, ...(payload as Record<string, unknown>), updated_at: now };
            rows[i] = next;
            updated.push(next);
          }
        }
        return { data: updated, error: null };
      }

      if (op === "delete") {
        state[table] = rows.filter((row) => !filters.every((fn) => fn(row)));
        return { data: [], error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      return { data: matched, error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (data: unknown) => {
        op = "insert";
        payload = data;
        return chain;
      },
      update: (data: unknown) => {
        op = "update";
        payload = data;
        return chain;
      },
      delete: () => {
        op = "delete";
        return chain;
      },
      eq: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return chain;
      },
      is: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return chain;
      },
      in: (col: string, vals: unknown[]) => {
        filters.push((row) => vals.includes(row[col]));
        return chain;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return chain;
      },
      single: async () => {
        const res = await execute();
        return {
          data: res.data[0] ?? null,
          error: res.data.length === 0 ? { message: "Not found" } : null,
        };
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: null };
      },
      then: (resolve: (v: unknown) => void, reject?: (err: unknown) => void) =>
        execute().then(resolve, reject),
    };

    return chain;
  }

  return {
    from: (table: keyof MockDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedPhase24Db(): MockDbState {
  const allComponents = [
    {
      id: COMP_CPU,
      category_id: CAT_CPU,
      slug: "ryzen-7-7800x3d",
      sku_code: "CPU-7800X3D",
      brand: "AMD",
      model_name: "Ryzen 7 7800X3D",
      short_spec_summary: "AM5",
      socket: "AM5",
      ddr_generation: "DDR5",
      form_factor: null,
      tdp_watts: 120,
      peak_watts: 162,
      wattage_rating: null,
      has_igpu: true,
      length_mm: null,
      height_mm: null,
      specs: {
        cores: 8,
        threads: 16,
        architecture: "Zen 4",
        maxMemorySpeedMhz: 6000,
        supportedRamTypes: ["DDR5"],
        includesStockCooler: true,
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_MOBO,
      category_id: CAT_MOBO,
      slug: "b650-plus",
      sku_code: "MB-B650",
      brand: "ASUS",
      model_name: "TUF B650-Plus",
      short_spec_summary: "ATX AM5",
      socket: "AM5",
      ddr_generation: "DDR5",
      form_factor: "ATX",
      tdp_watts: null,
      peak_watts: null,
      wattage_rating: null,
      has_igpu: null,
      length_mm: null,
      height_mm: null,
      specs: {
        chipset: "B650",
        supportedCpuGenerations: ["Zen 4", "Zen 5"],
        ramSlots: 4,
        maxRamGb: 128,
        maxMemorySpeedMhz: 6400,
        supportsEcc: false,
        m2SlotCount: 3,
        sataPorts: 4,
        pcieX16Slots: 1,
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_RAM,
      category_id: CAT_RAM,
      slug: "ddr5-32gb",
      sku_code: "RAM-32",
      brand: "G.Skill",
      model_name: "Flare X5 32GB",
      short_spec_summary: "DDR5-6000",
      socket: null,
      ddr_generation: "DDR5",
      form_factor: "DIMM",
      tdp_watts: null,
      peak_watts: null,
      wattage_rating: null,
      has_igpu: null,
      length_mm: null,
      height_mm: null,
      specs: { capacityPerStickGb: 16, sticksInKit: 2, totalCapacityGb: 32, frequencyMhz: 6000 },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_SSD,
      category_id: CAT_SSD,
      slug: "sn850x-1tb",
      sku_code: "SSD-1TB",
      brand: "WD",
      model_name: "SN850X 1TB",
      short_spec_summary: "NVMe",
      socket: null,
      ddr_generation: null,
      form_factor: "M.2 2280",
      tdp_watts: null,
      peak_watts: null,
      wattage_rating: null,
      has_igpu: null,
      length_mm: null,
      height_mm: null,
      specs: { capacityGb: 1000, interface: "NVMe PCIe 4.0" },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_PSU,
      category_id: CAT_PSU,
      slug: "rm750e",
      sku_code: "PSU-750",
      brand: "Corsair",
      model_name: "RM750e",
      short_spec_summary: "750W Gold",
      socket: null,
      ddr_generation: null,
      form_factor: "ATX",
      tdp_watts: null,
      peak_watts: null,
      wattage_rating: 750,
      has_igpu: null,
      length_mm: null,
      height_mm: null,
      specs: {
        efficiencyRating: "80+ Gold",
        connectors: { native16Pin: 1, pcie8Pin: 4, eps8Pin: 2, sata: 6 },
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_CASE,
      category_id: CAT_CASE,
      slug: "lancool-216",
      sku_code: "CASE-216",
      brand: "Lian Li",
      model_name: "Lancool 216",
      short_spec_summary: "ATX Case",
      socket: null,
      ddr_generation: null,
      form_factor: "ATX",
      tdp_watts: null,
      peak_watts: null,
      wattage_rating: null,
      has_igpu: null,
      length_mm: null,
      height_mm: null,
      specs: {
        supportedMoboFormFactors: ["ATX", "Micro-ATX"],
        supportedPsuFormFactors: ["ATX"],
        maxGpuLengthMm: 350,
        maxCpuCoolerHeightMm: 180,
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
  ];

  return {
    profiles: [
      {
        id: CUST_A_ID,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Aarav Verma",
        email: "aarav@buildmyrig.in",
        phone: "+919876543210",
        email_verified_at: "2026-12-01T00:00:00Z",
        default_city: "Bengaluru",
        default_state: "Karnataka",
        default_pincode: "560002",
        deleted_at: null,
      },
    ],
    customer_addresses: [],
    shops: [
      {
        id: SHOP_ACTIVE_ID,
        owner_user_id: "55555555-5555-4555-8555-555555555501",
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        description: "Custom PC builders",
        logo_path: null,
        banner_path: null,
        contact_email: "sales@alphapc.in",
        contact_phone: "+919800011122",
        whatsapp_number: "9800011122",
        address_line1: "SP Road 42",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560002",
        service_areas: ["Bengaluru"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
        latitude: null,
        longitude: null,
        whatsapp_greeting: "Thanks for reaching Alpha PC Builders!",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_categories: [
      {
        id: CAT_CPU,
        slug: "processor",
        name: "Processor",
        display_order: 1,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_MOBO,
        slug: "motherboard",
        name: "Motherboard",
        display_order: 2,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_RAM,
        slug: "ram",
        name: "RAM",
        display_order: 3,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: true,
        max_quantity: 4,
      },
      {
        id: CAT_SSD,
        slug: "ssd",
        name: "SSD",
        display_order: 4,
        is_active: true,
        is_required_in_build: false,
        allow_multiple: true,
        max_quantity: 4,
      },
      {
        id: CAT_PSU,
        slug: "psu",
        name: "Power Supply",
        display_order: 5,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_CASE,
        slug: "cabinet",
        name: "Cabinet",
        display_order: 6,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
    ],
    components: allComponents,
    component_images: [],
    shop_components: allComponents.map((c) => ({
      shop_id: SHOP_ACTIVE_ID,
      component_id: c.id,
      availability_status: "AVAILABLE",
      is_enabled: true,
      approval_status: "APPROVED",
    })),
    pc_builds: [],
    pc_build_items: [],
    enquiries: [],
    enquiry_items: [],
    enquiry_status_history: [],
    enquiry_activities: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("Phase 24 WhatsApp Click-to-Chat Integration & Message Generation", () => {
  it("validates and normalizes international & 10-digit WhatsApp numbers without guessing missing data", () => {
    const indian10 = validateAndNormalizeShopWhatsApp("9876543210");
    expect(indian10.valid).toBe(true);
    expect(indian10.e164).toBe("+919876543210");
    expect(indian10.waDigits).toBe("919876543210");

    const intl = validateAndNormalizeShopWhatsApp("+1 (415) 555-2671");
    expect(intl.valid).toBe(true);
    expect(intl.waDigits).toBe("14155552671");

    expect(validateAndNormalizeShopWhatsApp(null).valid).toBe(false);
    expect(validateAndNormalizeShopWhatsApp("").valid).toBe(false);
    expect(validateAndNormalizeShopWhatsApp("abc123").valid).toBe(false);
    expect(validateAndNormalizeShopWhatsApp("9999999999").valid).toBe(false);
    expect(validateAndNormalizeShopWhatsApp("12345").valid).toBe(false);
  });

  it("formats sanitized Click-to-Chat messages cleanly with special characters, compact fallback, and zero prices", () => {
    const mockSource = {
      enquiryNo: "BMR-ENQ-2026-7K9P4M",
      buildName: "Creator & Dev Build #1",
      compatibilityStatus: "COMPATIBLE" as const,
      estimatedLoadWatts: 250,
      recommendedPsuWatts: 350,
      shopPublicDetails: { name: "Alpha PC Builders" },
      customerContactSnapshot: {
        fullName: "Aarav Verma",
        phone: "+919876543210",
        email: "aarav@buildmyrig.in",
        city: "Bengaluru",
        pincode: "560002",
      },
      customerRequirements: {
        intendedUsage: "Video & Code compilation (C++ / C# & Unreal?)",
        specialRequirements: "Silent fans; zero RGB.",
        additionalNotes: "Line 1\u0007\n\n\n\nLine 2 & check BIOS!",
      },
      configurationSnapshot: {
        snapshotVersion: "22.1.0" as const,
        preparedAt: "2026-12-12T10:00:00Z",
        buildId: "00000000-0000-4000-8000-000000000001",
        buildVersion: 1,
        customerId: CUST_A_ID,
        buildName: "Creator & Dev Build #1",
        purpose: "PROGRAMMING_DEV",
        shop: {
          id: SHOP_ACTIVE_ID,
          slug: "alpha-pc",
          name: "Alpha PC Builders",
          city: "Bengaluru",
          state: "KA",
          addressLine1: "SP Road",
          contactPhone: "+919800011122",
          whatsappNumber: "+919800011122",
        },
        customerContact: {
          fullName: "Aarav Verma",
          phone: "+919876543210",
          email: "aarav@buildmyrig.in",
          city: "Bengaluru",
          pincode: "560002",
        },
        items: [],
        compatibility: {
          overallOutcome: "COMPATIBLE" as const,
          engineVersion: "21.1.0",
          findingsCount: 8,
          needsReviewCount: 0,
          incompatibleCount: 0,
          missingSpecGaps: [],
        },
        psuRecommendation: {
          estimatedSystemLoadWatts: 250,
          recommendedPsuWatts: 350,
          psuStatus: "COMPATIBLE" as const,
        },
        requirements: {},
        readinessStatus: "READY_FOR_ENQUIRY" as const,
      },
      items: [
        {
          categoryName: "Processor",
          brand: "AMD",
          modelName: "Ryzen 7 7800X3D",
          quantity: 1,
          specsSnapshot: { architecture: "Zen 4" },
        },
        {
          categoryName: "RAM",
          brand: "G.Skill",
          modelName: "Flare X5 32GB",
          quantity: 2,
          specsSnapshot: { totalCapacityGb: 32, frequencyMhz: 6000 },
        },
      ],
    };

    const full = generateEnquiryWhatsAppMessage(mockSource, "Welcome!");
    expect(full.isCompact).toBe(false);
    expect(full.message).toContain("BMR-ENQ-2026-7K9P4M");
    expect(full.message).toContain("Alpha PC Builders");
    expect(full.message).toContain("Ryzen 7 7800X3D (x1)");
    expect(full.message).toContain("Flare X5 32GB (x2)");
    expect(full.message).toContain("Recommended PSU: 350W+");
    expect(full.message).not.toContain("\u0007");
    expect(full.message.toLowerCase()).not.toContain("purchase_price");

    const url = buildWhatsAppClickToChatUrl("919800011122", full.message);
    const parsed = new URL(url);
    expect(parsed.origin).toBe("https://wa.me");
    expect(parsed.pathname).toBe("/919800011122");
    expect(parsed.searchParams.get("text")).toContain("BMR-ENQ-2026-7K9P4M");
    expect(parsed.searchParams.get("text")).toContain("Unreal?");

    // Compact mode kicks in under small maxChars WITHOUT dropping components
    const compact = generateEnquiryWhatsAppMessage(mockSource, "Welcome!", { maxChars: 200 });
    expect(compact.isCompact).toBe(true);
    expect(compact.message).toContain("BMR-ENQ-2026-7K9P4M");
    expect(compact.message).toContain("Ryzen 7 7800X3D (x1)");
    expect(compact.message).toContain("Flare X5 32GB (x2)");
  });

  it("records LINK_GENERATED, CLICKED_OPEN (NEW -> WHATSAPP_INITIATED, never CONTACTED/SENT), and CUSTOMER_REPORTED_SENT cleanly", async () => {
    const state = seedPhase24Db();
    const supabase = createPhase24Supabase(state);

    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Creator Rig",
        purpose: "PROGRAMMING_DEV",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 1 },
          { componentId: COMP_SSD, quantity: 1 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
        ],
      }),
      { supabase },
    );

    const created = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: saved.build.id,
        idempotencyKey: "enq_wa_flow_01",
      }),
      { supabase },
    );
    expect(created.enquiry.status).toBe("NEW");

    // 1. Initial GET handoff ready using shop normalized number
    const initial = await getEnquiryWhatsAppHandoff(CUST_A, created.enquiry.id, { supabase });
    expect(initial.available).toBe(true);
    expect(initial.clickToChatUrl).toMatch(/^https:\/\/wa\.me\/919800011122\?text=/);
    expect(findForbiddenCommercialKeys(initial)).toEqual([]);

    // 2. LINK_GENERATED keeps status NEW
    const genRes = await recordEnquiryWhatsAppEvent(
      CUST_A,
      created.enquiry.id,
      whatsappActionRequestSchema.parse({ event: "LINK_GENERATED" }),
      { supabase },
    );
    expect(genRes.enquiry.status).toBe("NEW");
    expect(genRes.enquiry.whatsappUrlGeneratedAt).not.toBeNull();
    expect(genRes.enquiry.activities.map((a) => a.activityType)).toContain(
      "WHATSAPP_LINK_GENERATED",
    );

    // 3. CLICKED_OPEN transitions NEW -> WHATSAPP_INITIATED (never CONTACTED/SENT) and counts open attempts
    const click1 = await recordEnquiryWhatsAppEvent(
      CUST_A,
      created.enquiry.id,
      whatsappActionRequestSchema.parse({ event: "CLICKED_OPEN" }),
      { supabase },
    );
    expect(click1.enquiry.status).toBe("WHATSAPP_INITIATED");
    expect(click1.enquiry.whatsappOpenCount).toBe(1);
    expect(click1.enquiry.statusHistory.at(-1)?.toStatus).toBe("WHATSAPP_INITIATED");

    // Repeated click increments open count cleanly without adding duplicate history transitions
    const click2 = await recordEnquiryWhatsAppEvent(
      CUST_A,
      created.enquiry.id,
      whatsappActionRequestSchema.parse({ event: "CLICKED_OPEN" }),
      { supabase },
    );
    expect(click2.enquiry.status).toBe("WHATSAPP_INITIATED");
    expect(click2.enquiry.whatsappOpenCount).toBe(2);
    expect(click2.enquiry.statusHistory).toHaveLength(2);

    // 4. Customer self-report records WHATSAPP_CUSTOMER_REPORTED_SENT without altering status to CONTACTED
    const reported = await recordEnquiryWhatsAppEvent(
      CUST_A,
      created.enquiry.id,
      whatsappActionRequestSchema.parse({ event: "CUSTOMER_REPORTED_SENT" }),
      { supabase },
    );
    expect(reported.enquiry.status).toBe("WHATSAPP_INITIATED");
    expect(reported.enquiry.customerConfirmedSentAt).not.toBeNull();
    expect(reported.enquiry.activities.map((a) => a.activityType)).toContain(
      "WHATSAPP_CUSTOMER_REPORTED_SENT",
    );

    // 5. Security isolation & missing number / suspended shop handling
    await expect(
      getEnquiryWhatsAppHandoff(CUST_B, created.enquiry.id, { supabase }),
    ).rejects.toThrow();
    await expect(
      recordEnquiryWhatsAppEvent(
        SHOP_OWNER_USER,
        created.enquiry.id,
        whatsappActionRequestSchema.parse({ event: "CLICKED_OPEN" }),
        { supabase },
      ),
    ).rejects.toThrow();

    expect(() => assertNoClientWhatsAppSpoofFields({ whatsappNumber: "+911234567890" })).toThrow();
    expect(() => assertNoClientWhatsAppSpoofFields({ deliveredAt: "2026-12-12" })).toThrow();

    // Missing shop WhatsApp number -> graceful fallback (available: false, clickToChatUrl: null)
    state.shops[0]!.whatsapp_number = "";
    const missingWa = await getEnquiryWhatsAppHandoff(CUST_A, created.enquiry.id, { supabase });
    expect(missingWa.available).toBe(false);
    expect(missingWa.clickToChatUrl).toBeNull();
    expect(missingWa.unavailableReason).toBe("MISSING_OR_INVALID_WHATSAPP");
    expect(missingWa.shopPublicContact.contactPhone).toBe("+919800011122");

    // Suspended shop blocks click execution
    state.shops[0]!.whatsapp_number = "9800011122";
    state.shops[0]!.approval_status = "SUSPENDED";
    const suspendedGet = await getEnquiryWhatsAppHandoff(CUST_A, created.enquiry.id, { supabase });
    expect(suspendedGet.available).toBe(false);
    expect(suspendedGet.unavailableReason).toBe("SHOP_SUSPENDED_OR_UNAVAILABLE");
    await expect(
      recordEnquiryWhatsAppEvent(
        CUST_A,
        created.enquiry.id,
        whatsappActionRequestSchema.parse({ event: "CLICKED_OPEN" }),
        { supabase },
      ),
    ).rejects.toThrow(/suspended/i);
  });
});
