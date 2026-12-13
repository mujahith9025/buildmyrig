import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { dedupeNotifications } from "@/hooks/use-live-notifications";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  buildCustomerTimelineMilestones,
  CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS,
} from "@/lib/enquiry/customer-visibility";
import {
  defaultExternalNotificationProvider,
  getNotificationChannelStatus,
} from "@/lib/notifications/provider";
import { saveBuildRequestSchema } from "@/lib/validation/builder";
import { createEnquiryRequestSchema, customerEnquiryFilterSchema } from "@/lib/validation/enquiry";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { saveCustomerBuild } from "@/services/builder.service";
import {
  createCustomerEnquiry,
  getCustomerEnquiryDetail,
  queryCustomerEnquiries,
} from "@/services/enquiry.service";
import {
  dispatchNotification,
  listCustomerNotifications,
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
} from "@/services/notification.service";
import { performShopEnquiryAction } from "@/services/shop-enquiry.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CUST_B_ID = "bbbb1111-1111-4111-8111-111111111111";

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
  email: "neha@buildmyrig.in",
  fullName: "Neha Singh",
};

const SHOP_A_OWNER: AuthenticatedContext = {
  userId: "55555555-5555-4555-8555-555555555501",
  email: "ownerA@alphapc.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Alpha Owner",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_B_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "66666666-6666-4666-8666-666666666601",
  email: "ownerB@zenithpc.in",
  fullName: "Zenith Owner",
  shopId: SHOP_B_ID,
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
  enquiry_internal_notes: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase27Supabase(state: MockDbState): SupabaseClient<Database> {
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
          read_at: null,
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

function seedPhase27Db(): MockDbState {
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
      slug: "ddr5-32g",
      sku_code: "RAM-32G",
      brand: "Corsair",
      model_name: "Vengeance 32GB",
      short_spec_summary: "DDR5",
      socket: null,
      ddr_generation: "DDR5",
      form_factor: null,
      tdp_watts: null,
      peak_watts: null,
      wattage_rating: null,
      has_igpu: null,
      length_mm: null,
      height_mm: null,
      specs: { moduleCount: 2, capacityGb: 32, frequencyMhz: 6000, ecc: false },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_SSD,
      category_id: CAT_SSD,
      slug: "ssd-1tb",
      sku_code: "SSD-1TB",
      brand: "Samsung",
      model_name: "990 EVO 1TB",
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
      specs: { interfaceType: "NVMe M.2", capacityGb: 1000 },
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
      {
        id: CUST_B_ID,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Neha Singh",
        email: "neha@buildmyrig.in",
        phone: "+919876500000",
        email_verified_at: "2026-12-01T00:00:00Z",
        default_city: "Mumbai",
        default_state: "Maharashtra",
        default_pincode: "400001",
        deleted_at: null,
      },
      { id: SHOP_A_OWNER.userId, full_name: "Alpha Owner", role: "SHOP_OWNER" },
    ],
    customer_addresses: [],
    shops: [
      {
        id: SHOP_A_ID,
        owner_user_id: SHOP_A_OWNER.userId,
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        description: "Shop A",
        logo_path: null,
        banner_path: null,
        contact_email: "sales@alphapc.in",
        contact_phone: "+919800011122",
        whatsapp_number: "+919800011122",
        show_whatsapp_publicly: true,
        address_line1: "100 SP Road",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560002",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: SHOP_B_ID,
        owner_user_id: SHOP_B_OWNER.userId,
        slug: "zenith-pc-mumbai",
        name: "Zenith PC Mumbai",
        description: "Shop B",
        logo_path: null,
        banner_path: null,
        contact_email: "sales@zenithpc.in",
        contact_phone: "+919811122233",
        whatsapp_number: "+919811122233",
        show_whatsapp_publicly: true,
        address_line1: "22 Lamington Rd",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400007",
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
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
        is_active: true,
      },
      {
        id: CAT_MOBO,
        slug: "motherboard",
        name: "Motherboard",
        display_order: 2,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
        is_active: true,
      },
      {
        id: CAT_RAM,
        slug: "ram",
        name: "RAM",
        display_order: 3,
        is_required_in_build: true,
        allow_multiple: true,
        max_quantity: 4,
        is_active: true,
      },
      {
        id: CAT_SSD,
        slug: "ssd",
        name: "SSD",
        display_order: 4,
        is_required_in_build: false,
        allow_multiple: true,
        max_quantity: 4,
        is_active: true,
      },
      {
        id: CAT_PSU,
        slug: "psu",
        name: "Power Supply",
        display_order: 5,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
        is_active: true,
      },
      {
        id: CAT_CASE,
        slug: "cabinet",
        name: "Cabinet",
        display_order: 6,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
        is_active: true,
      },
    ],
    components: allComponents,
    component_images: [],
    shop_components: [SHOP_A_ID, SHOP_B_ID].flatMap((shopId) =>
      allComponents.map((c) => ({
        shop_id: shopId,
        component_id: c.id,
        availability_status: "AVAILABLE",
        stock_status: "IN_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
      })),
    ),
    pc_builds: [],
    pc_build_items: [],
    enquiries: [],
    enquiry_items: [],
    enquiry_status_history: [],
    enquiry_activities: [],
    enquiry_internal_notes: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("Phase 27: Customer Enquiry Tracking, Progress Timeline & Persistent Notifications", () => {
  it("tracks customer-scoped enquiries with search, status/shop/date filtering, latest visible activity, and cross-customer isolation", async () => {
    const state = seedPhase27Db();
    const supabase = createPhase27Supabase(state);

    const buildA1 = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Alpha Studio Rig",
        purpose: "VIDEO_EDITING",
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

    const buildA2 = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "zenith-pc-mumbai",
        name: "Zenith Gaming Box",
        purpose: "GAMING",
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

    const buildB1 = await saveCustomerBuild(
      CUST_B,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Customer B Build",
        purpose: "OFFICE_PRODUCTIVITY",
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

    const enqA1 = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: buildA1.build.id,
        idempotencyKey: "p27_custA_1",
        acknowledgeManualReview: true,
      }),
      { supabase, adminClient: supabase },
    );
    const enqA2 = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: buildA2.build.id,
        idempotencyKey: "p27_custA_2",
        acknowledgeManualReview: true,
      }),
      { supabase, adminClient: supabase },
    );
    await createCustomerEnquiry(
      CUST_B,
      createEnquiryRequestSchema.parse({
        buildId: buildB1.build.id,
        idempotencyKey: "p27_custB_1",
        acknowledgeManualReview: true,
      }),
      { supabase, adminClient: supabase },
    );

    // Shop moves enqA1 to CONTACTED and records private note + private comm log
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      enqA1.enquiry.id,
      { action: "UPDATE_STATUS", toStatus: "CONTACTED", expectedVersion: 1 },
      { supabase, adminClient: supabase },
    );
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      enqA1.enquiry.id,
      {
        action: "ADD_NOTE",
        noteText: "Secret internal cost margin note",
        internalQuoteRef: "SECRET-MARGIN-77",
      },
      { supabase },
    );
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      enqA1.enquiry.id,
      { action: "LOG_COMMUNICATION", communicationChannel: "PHONE_CALL" },
      { supabase },
    );

    // Customer A only sees their own 2 enquiries (never Customer B's!)
    const allA = await queryCustomerEnquiries(CUST_A, {}, { supabase });
    expect(allA.items).toHaveLength(2);
    expect(allA.shops.map((s) => s.id).sort()).toEqual([SHOP_A_ID, SHOP_B_ID].sort());

    // Filter by shop + status + reference search
    const byShop = await queryCustomerEnquiries(
      CUST_A,
      customerEnquiryFilterSchema.parse({ shopId: SHOP_A_ID, status: "CONTACTED" }),
      { supabase },
    );
    expect(byShop.items).toHaveLength(1);
    expect(byShop.items[0]?.id).toBe(enqA1.enquiry.id);
    // Latest visible activity MUST NOT leak SHOP_NOTE_ADDED or SHOP_COMMUNICATION_LOGGED
    expect(byShop.items[0]?.latestVisibleActivity?.activityType).toBe("SHOP_STATUS_UPDATED");
    expect(findForbiddenCommercialKeys(byShop)).toEqual([]);

    const byRef = await queryCustomerEnquiries(
      CUST_A,
      customerEnquiryFilterSchema.parse({ q: enqA2.enquiry.enquiryNo }),
      { supabase },
    );
    expect(byRef.items).toHaveLength(1);
    expect(byRef.items[0]?.id).toBe(enqA2.enquiry.id);

    // Cross-customer detail inspection rejected cleanly
    await expect(
      getCustomerEnquiryDetail(CUST_B, enqA1.enquiry.id, { supabase }),
    ).rejects.toMatchObject({ status: 404 });

    // Customer A detail excludes private notes and forbidden commercial keys
    const detailA = await getCustomerEnquiryDetail(CUST_A, enqA1.enquiry.id, { supabase });
    expect(JSON.stringify(detailA)).not.toContain("Secret internal cost margin note");
    expect(JSON.stringify(detailA)).not.toContain("SECRET-MARGIN-77");
    expect(findForbiddenCommercialKeys(detailA)).toEqual([]);
  });

  it("builds truthful customer status timeline descriptions and never implies WhatsApp delivery", () => {
    const milestones = buildCustomerTimelineMilestones("UNDER_DISCUSSION", [
      {
        id: "h1",
        fromStatus: null,
        toStatus: "NEW",
        changeReason: "Submitted",
        createdAt: "2026-12-12T08:00:00Z",
      },
      {
        id: "h2",
        fromStatus: "NEW",
        toStatus: "WHATSAPP_INITIATED",
        changeReason: "Customer opened WhatsApp",
        createdAt: "2026-12-12T08:05:00Z",
      },
      {
        id: "h3",
        fromStatus: "WHATSAPP_INITIATED",
        toStatus: "CONTACTED",
        changeReason: "Shop contacted customer",
        createdAt: "2026-12-12T08:30:00Z",
      },
      {
        id: "h4",
        fromStatus: "CONTACTED",
        toStatus: "UNDER_DISCUSSION",
        changeReason: "Discussing GPU choice",
        createdAt: "2026-12-12T09:00:00Z",
      },
    ]);

    const waStep = milestones.find((m) => m.status === "WHATSAPP_INITIATED")!;
    expect(waStep.description).toBe(CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS.WHATSAPP_INITIATED);
    expect(waStep.description).not.toMatch(/delivered|read/i);
    expect(waStep.isShopRecordedUpdate).toBe(false);

    const contactedStep = milestones.find((m) => m.status === "CONTACTED")!;
    expect(contactedStep.state).toBe("completed");
    expect(contactedStep.isShopRecordedUpdate).toBe(true);

    const activeStep = milestones.find((m) => m.status === "UNDER_DISCUSSION")!;
    expect(activeStep.state).toBe("current");

    const cancelledMilestones = buildCustomerTimelineMilestones("CANCELLED", [
      {
        id: "c1",
        fromStatus: null,
        toStatus: "NEW",
        changeReason: "Submitted",
        createdAt: "2026-12-12T08:00:00Z",
      },
      {
        id: "c2",
        fromStatus: "NEW",
        toStatus: "CANCELLED",
        changeReason: "Customer cancelled",
        createdAt: "2026-12-12T10:00:00Z",
      },
    ]);
    expect(cancelledMilestones.map((m) => m.status)).toEqual(["NEW", "CANCELLED"]);
    expect(cancelledMilestones[1]?.state).toBe("cancelled");
  });

  it("manages persistent customer notifications, deduplication, read/unread state, and cross-customer isolation", async () => {
    const state = seedPhase27Db();
    const supabase = createPhase27Supabase(state);

    const buildA = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Notification Rig",
        purpose: "GAMING",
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
        buildId: buildA.build.id,
        idempotencyKey: "p27_notif_1",
        acknowledgeManualReview: true,
      }),
      { supabase, adminClient: supabase },
    );

    // Duplicate notification dispatch with identical dedupeKey is suppressed cleanly
    const dupRes = await dispatchNotification(supabase, {
      userId: CUST_A_ID,
      targetRole: "CUSTOMER",
      eventType: "ENQUIRY_CREATED",
      title: "Duplicate Attempt",
      body: "Should be deduplicated",
      entityType: "enquiries",
      entityId: created.enquiry.id,
      dedupeKey: `enquiry:${created.enquiry.id}:created`,
    });
    expect(dupRes.created).toBe(false);
    expect(dupRes.deduplicated).toBe(true);

    // Shop moves through CONTACTED and QUOTATION_SHARED
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      created.enquiry.id,
      { action: "UPDATE_STATUS", toStatus: "CONTACTED", expectedVersion: 1 },
      { supabase, adminClient: supabase },
    );
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      created.enquiry.id,
      {
        action: "UPDATE_STATUS",
        toStatus: "QUOTATION_SHARED",
        expectedVersion: 2,
        quotationRef: "QTN-INTERNAL-888",
      },
      { supabase, adminClient: supabase },
    );

    const feedA = await listCustomerNotifications(CUST_A, {}, { supabase });
    expect(feedA.unreadCount).toBe(3); // ENQUIRY_CREATED + ENQUIRY_CONTACTED + ENQUIRY_QUOTATION_SHARED
    expect(feedA.items[0]?.destinationUrl).toBe(`/my-enquiries/${created.enquiry.id}`);
    expect(JSON.stringify(feedA)).not.toContain("QTN-INTERNAL-888");
    expect(findForbiddenCommercialKeys(feedA)).toEqual([]);

    // Customer B has zero access to Customer A's notifications
    const feedB = await listCustomerNotifications(CUST_B, {}, { supabase });
    expect(feedB.items).toHaveLength(0);
    await expect(
      markCustomerNotificationRead(CUST_B, feedA.items[0]!.id, { supabase }),
    ).rejects.toMatchObject({ status: 404 });

    // Customer A marks one notification read, then marks all remaining read
    const markedOne = await markCustomerNotificationRead(CUST_A, feedA.items[0]!.id, { supabase });
    expect(markedOne.isRead).toBe(true);
    expect(markedOne.readAt).toBeTruthy();

    const afterOne = await listCustomerNotifications(CUST_A, { unreadOnly: true }, { supabase });
    expect(afterOne.unreadCount).toBe(2);
    expect(afterOne.items).toHaveLength(2);

    const allRead = await markAllCustomerNotificationsRead(CUST_A, { supabase });
    expect(allRead.markedCount).toBe(2);

    const finalFeed = await listCustomerNotifications(CUST_A, {}, { supabase });
    expect(finalFeed.unreadCount).toBe(0);

    // UI hook dedupe helper suppresses duplicate IDs from Realtime/poll overlap
    const deduped = dedupeNotifications([feedA.items[0]!, feedA.items[0]!, feedA.items[1]!]);
    expect(deduped).toHaveLength(2);
  });

  it("honestly reports external email and push configuration state without faking delivery", async () => {
    const status = getNotificationChannelStatus();
    expect(status.inApp.enabled).toBe(true);

    const emailOutcome = await defaultExternalNotificationProvider.sendEmail({
      toUserId: CUST_A_ID,
      subject: "Test",
      textBody: "Test",
    });
    expect(emailOutcome.sent).toBe(false);

    const pushOutcome = await defaultExternalNotificationProvider.sendPush({
      toUserId: CUST_A_ID,
      title: "Test",
      body: "Test",
      url: "/my-enquiries",
    });
    expect(pushOutcome.sent).toBe(false);
  });
});
