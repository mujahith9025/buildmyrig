import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { ADMIN_EXPORT_TYPES, adminAnalyticsFilterSchema } from "@/lib/validation/admin-analytics";
import {
  exportAdminReportCsv,
  getAdminComprehensiveAnalytics,
  listAdminAuditLogsFiltered,
  resolveAdminDateWindow,
} from "@/services/admin-analytics.service";
import type { Database } from "@/types/database.types";

const SUPER_ADMIN: AuthenticatedContext = {
  userId: "99990000-0000-4000-8000-000000000001",
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Platform Founder",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

const SHOP_OWNER: AuthenticatedContext = {
  userId: "55555555-5555-4555-8555-555555555501",
  email: "owner@alphapc.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Alpha Owner",
  shopId: "11111111-1111-4111-8111-111111111101",
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const CUSTOMER: AuthenticatedContext = {
  userId: "aaaa1111-1111-4111-8111-111111111111",
  email: "aarav@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Aarav Verma",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

interface MockDbState {
  profiles: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_follow_ups: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase29Supabase(state: MockDbState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof MockDbState) {
    let op: "select" | "insert" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;

    const execute = async () => {
      const rows = state[table];
      const now = new Date().toISOString();

      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const created = items.map((item) => ({
          id: `99999999-9999-4999-8999-${String(++seq).padStart(12, "0")}`,
          created_at: now,
          ...(item as Record<string, unknown>),
        }));
        rows.push(...created);
        return { data: created, error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      if (limitNum !== null) {
        matched = matched.slice(0, limitNum);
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
      eq: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return chain;
      },
      is: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return chain;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return chain;
      },
      limit: (n: number) => {
        limitNum = n;
        return chain;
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

function seedPhase29Db(): MockDbState {
  const SHOP_A = "11111111-1111-4111-8111-111111111101";
  const SHOP_B = "11111111-1111-4111-8111-111111111102";
  const SHOP_C = "11111111-1111-4111-8111-111111111103";

  return {
    profiles: [
      {
        id: "c1",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Aarav Verma",
        email: "secret-aarav@buildmyrig.in",
        phone: "+919999988888",
        default_city: "Bengaluru",
        created_at: "2026-12-01T10:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "c2",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Neha Singh",
        email: "secret-neha@buildmyrig.in",
        phone: "+919999977777",
        default_city: "Mumbai",
        created_at: "2026-11-15T10:00:00.000Z", // Previous month
        deleted_at: null,
      },
      {
        id: "c3",
        role: "CUSTOMER",
        account_status: "SUSPENDED",
        full_name: "Suspended User",
        email: "secret-susp@buildmyrig.in",
        phone: "+919999966666",
        default_city: "Bengaluru",
        created_at: "2026-12-12T04:00:00.000Z", // Today
        deleted_at: null,
      },
      {
        id: "s1",
        role: "SHOP_OWNER",
        account_status: "ACTIVE",
        full_name: "Owner A",
        default_city: "Bengaluru",
        created_at: "2026-11-01T10:00:00.000Z",
        deleted_at: null,
      },
    ],
    shops: [
      {
        id: SHOP_A,
        owner_user_id: "s1",
        name: "Alpha PC Builders",
        city: "Bengaluru",
        state: "Karnataka",
        approval_status: "APPROVED",
        is_active: true,
        reviewed_at: "2026-11-05T10:00:00.000Z",
        created_at: "2026-11-02T10:00:00.000Z",
        updated_at: "2026-12-12T08:00:00.000Z",
        deleted_at: null,
      },
      {
        id: SHOP_B,
        owner_user_id: "s1",
        name: "Zenith Mumbai",
        city: "Mumbai",
        state: "Maharashtra",
        approval_status: "APPROVED",
        is_active: false,
        reviewed_at: "2026-12-02T10:00:00.000Z",
        created_at: "2026-12-01T10:00:00.000Z",
        updated_at: "2026-12-10T08:00:00.000Z",
        deleted_at: null,
      },
      {
        id: SHOP_C,
        owner_user_id: "s1",
        name: "Pending Rig Shop",
        city: "Delhi",
        state: "Delhi",
        approval_status: "PENDING_APPROVAL",
        is_active: false,
        approved_at: null,
        created_at: "2026-12-12T06:00:00.000Z",
        updated_at: "2026-12-12T06:00:00.000Z",
        deleted_at: null,
      },
    ],
    components: [
      {
        id: "comp1",
        sku_code: "CPU-01",
        brand: "AMD",
        model_name: "=SUM(1,1) Ryzen 9",
        approval_status: "APPROVED",
        is_active: true,
        created_at: "2026-12-03T10:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "comp2",
        sku_code: "GPU-01",
        brand: "NVIDIA",
        model_name: "RTX 4070",
        approval_status: "PENDING_APPROVAL",
        is_active: true,
        created_at: "2026-12-12T05:00:00.000Z",
        deleted_at: null,
      },
    ],
    component_categories: [
      { id: "cat1", name: "Processor", is_active: true },
      { id: "cat2", name: "GPU", is_active: true },
    ],
    shop_components: [
      {
        id: "sc1",
        shop_id: SHOP_A,
        component_id: "comp1",
        availability_status: "AVAILABLE",
        is_enabled: true,
        updated_at: "2026-12-11T10:00:00.000Z",
      },
    ],
    pc_builds: [
      {
        id: "b1",
        customer_id: "c1",
        shop_id: SHOP_A,
        created_at: "2026-12-03T10:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "b2",
        customer_id: "c2",
        shop_id: SHOP_A,
        created_at: "2026-12-09T10:00:00.000Z",
        deleted_at: null,
      },
    ],
    enquiries: [
      {
        id: "e1",
        enquiry_no: "BMR-ENQ-2026-E00001",
        customer_id: "c1",
        shop_id: SHOP_A,
        build_name: "Alpha Build",
        status: "COMPLETED",
        compatibility_status: "COMPATIBLE",
        configuration_snapshot: { purpose: "GAMING" },
        last_shop_activity_at: "2026-12-10T12:00:00.000Z",
        created_at: "2026-12-10T08:00:00.000Z",
        updated_at: "2026-12-10T12:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "e2",
        enquiry_no: "BMR-ENQ-2026-E00002",
        customer_id: "c1",
        shop_id: SHOP_A,
        build_name: "Alpha Confirmed",
        status: "CONFIRMED",
        compatibility_status: "COMPATIBLE",
        configuration_snapshot: { purpose: "VIDEO_EDITING" },
        last_shop_activity_at: "2026-12-11T10:00:00.000Z",
        created_at: "2026-12-11T08:00:00.000Z",
        updated_at: "2026-12-11T10:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "e3",
        enquiry_no: "BMR-ENQ-2026-E00003",
        customer_id: "c2",
        shop_id: SHOP_A,
        build_name: "Alpha Cancelled",
        status: "CANCELLED",
        compatibility_status: "NEEDS_REVIEW",
        configuration_snapshot: { purpose: "GAMING" },
        last_shop_activity_at: null,
        created_at: "2026-12-06T08:00:00.000Z",
        updated_at: "2026-12-07T08:00:00.000Z",
        deleted_at: null,
      },
      {
        id: "e4",
        enquiry_no: "BMR-ENQ-2026-E00004",
        customer_id: "c2",
        shop_id: SHOP_B,
        build_name: "Zenith New",
        status: "NEW",
        compatibility_status: "COMPATIBLE",
        configuration_snapshot: { purpose: "OFFICE_PRODUCTIVITY" },
        last_shop_activity_at: null,
        created_at: "2026-11-20T08:00:00.000Z", // Previous month (> 7d old)
        updated_at: "2026-11-20T08:00:00.000Z",
        deleted_at: null,
      },
    ],
    enquiry_follow_ups: [
      {
        id: "fu1",
        enquiry_id: "e1",
        shop_id: SHOP_A,
        status: "COMPLETED",
        scheduled_for: "2026-12-10T10:00:00.000Z",
        completed_at: "2026-12-10T10:30:00.000Z",
        created_at: "2026-12-10T09:00:00.000Z",
      },
      {
        id: "fu2",
        enquiry_id: "e2",
        shop_id: SHOP_A,
        status: "PENDING",
        scheduled_for: "2026-12-11T09:00:00.000Z", // Overdue on 2026-12-12T12:00Z
        completed_at: null,
        created_at: "2026-12-11T08:30:00.000Z",
      },
    ],
    enquiry_activities: [
      {
        id: "act1",
        enquiry_id: "e1",
        activity_type: "SHOP_COMMUNICATION_LOGGED",
        actor_role: "SHOP_OWNER",
        description: "Shop called",
        metadata: {},
        created_at: "2026-12-10T10:00:00.000Z", // +2 hrs after e1 created_at!
      },
    ],
    audit_logs: [
      {
        id: "aud1",
        actor_user_id: SUPER_ADMIN.userId,
        actor_role: "SUPER_ADMIN",
        action: "SHOP_APPROVED",
        entity_type: "shops",
        entity_id: SHOP_A,
        before_state: { passwordHash: "should-never-appear" },
        after_state: { approvalStatus: "APPROVED", apiToken: "secret-tok", reason: "Verified GST" },
        created_at: "2026-12-12T07:00:00.000Z",
      },
    ],
    notifications: [{ id: "n1", target_role: "SUPER_ADMIN", read_at: null }],
  };
}

describe("Phase 29: Super Admin Advanced Dashboard, Analytics, Audit Logs & Privacy-Safe CSV Exports", () => {
  it("computes accurate platform overview, enquiry pipeline, customer aggregate analytics (zero PII), and date window calculations", async () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const db = seedPhase29Db();
    const adminClient = createPhase29Supabase(db);

    const allTime = await getAdminComprehensiveAnalytics(
      SUPER_ADMIN,
      adminAnalyticsFilterSchema.parse({ range: "ALL" }),
      { adminClient, now },
    );

    expect(allTime.overview.platformStats).toMatchObject({
      totalCustomers: 3,
      activeCustomers: 2,
      totalShops: 3,
      approvedShops: 2,
      pendingShops: 1,
      totalShopOwners: 1,
      totalComponents: 2,
      totalCategories: 2,
      totalSavedBuilds: 2,
      totalEnquiries: 4,
    });
    expect(allTime.overview.operationalStats).toMatchObject({
      pendingShopApprovals: 1,
      activeFollowUps: 1,
      overdueFollowUps: 1,
      unreadAdminNotifications: 1,
    });

    // Conversion: 2 (CONFIRMED+COMPLETED) / 4 = 50%
    expect(allTime.enquiryAnalytics.conversionRatePct).toBe(50);
    // Completion: 1 COMPLETED / 2 (CONFIRMED+COMPLETED) = 50%
    expect(allTime.enquiryAnalytics.completionRatePct).toBe(50);
    // Cancellation: 1 / 4 = 25%
    expect(allTime.enquiryAnalytics.cancellationRatePct).toBe(25);
    // Follow-up completion: 1 / 2 = 50%
    expect(allTime.enquiryAnalytics.followUpCompletionPct).toBe(50);
    // Average response time: e1 has +2h -> 2 hrs, sample size = 1
    expect(allTime.enquiryAnalytics.avgResponseHours).toBe(2);
    expect(allTime.enquiryAnalytics.responseSampleSize).toBe(1);

    // Customer aggregate stats NEVER expose email/phone PII
    expect(allTime.customerAnalytics.customersWithSavedBuilds).toBe(2);
    expect(allTime.customerAnalytics.customersWithEnquiries).toBe(2);
    expect(allTime.customerAnalytics.customersWithCompletedEnquiries).toBe(1);
    const serialized = JSON.stringify(allTime);
    expect(serialized).not.toContain("secret-aarav@buildmyrig.in");
    expect(serialized).not.toContain("+919999988888");
    expect(serialized).not.toContain("secret-tok");

    // Verify PREVIOUS_MONTH UTC filter isolates November records (c2, shopA reg, e4)
    const prevMonthWin = resolveAdminDateWindow("PREVIOUS_MONTH", undefined, undefined, now);
    expect(prevMonthWin.fromIso).toBe("2026-11-01T00:00:00.000Z");
    expect(prevMonthWin.toIso).toBe("2026-11-30T23:59:59.999Z");

    const prevMonthStats = await getAdminComprehensiveAnalytics(
      SUPER_ADMIN,
      adminAnalyticsFilterSchema.parse({ range: "PREVIOUS_MONTH" }),
      { adminClient, now },
    );
    expect(prevMonthStats.enquiryAnalytics.totalInWindow).toBe(1); // Only e4
    expect(prevMonthStats.enquiryAnalytics.avgResponseHours).toBeNull(); // No contact event on e4 -> never invented!
    expect(prevMonthStats.customerAnalytics.newRegistrationsInWindow).toBe(1); // Only c2
  });

  it("supports Shop Performance filtering, sanitized Audit Log filtering, and all 8 privacy-safe CSV exports", async () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const db = seedPhase29Db();
    const adminClient = createPhase29Supabase(db);

    const activeApprovedShops = await getAdminComprehensiveAnalytics(
      SUPER_ADMIN,
      adminAnalyticsFilterSchema.parse({
        range: "ALL",
        approval: "APPROVED",
        activityState: "ACTIVE",
        city: "Bengaluru",
      }),
      { adminClient, now },
    );
    expect(activeApprovedShops.shopPerformance).toHaveLength(1);
    expect(activeApprovedShops.shopPerformance[0]?.shopName).toBe("Alpha PC Builders");
    expect(activeApprovedShops.shopPerformance[0]?.conversionRatePct).toBe(66.7); // 2 of 3 in Shop A

    // Audit log filtering strips secrets (passwordHash, apiToken) cleanly
    const auditPage = await listAdminAuditLogsFiltered(
      SUPER_ADMIN,
      { actorRole: "SUPER_ADMIN", action: "APPROVED", page: 1, pageSize: 10 },
      { adminClient, now },
    );
    expect(auditPage.items).toHaveLength(1);
    expect(auditPage.items[0]?.reason).toBe("Verified GST");
    expect(JSON.stringify(auditPage)).not.toContain("secret-tok");
    expect(JSON.stringify(auditPage)).not.toContain("should-never-appear");

    // Export all 8 report types cleanly with formula injection protection & zero PII
    for (const exportType of ADMIN_EXPORT_TYPES) {
      const exported = await exportAdminReportCsv(
        SUPER_ADMIN,
        exportType,
        { range: "ALL" },
        {
          adminClient,
          now,
        },
      );
      expect(exported.csv.length).toBeGreaterThan(10);
      expect(exported.csv).not.toContain("secret-aarav@buildmyrig.in");
      expect(exported.csv).not.toContain("secret-tok");
      if (exportType === "COMPONENT_CATALOGUE") {
        expect(exported.csv).toContain("'=SUM(1,1) Ryzen 9");
      }
    }
    expect(db.audit_logs.some((a) => a.action === "ADMIN_REPORT_EXPORTED")).toBe(true);
  });

  it("strictly denies Shop Owners & Customers (403 FORBIDDEN) and handles 1,500+ records cleanly", async () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const db = seedPhase29Db();

    // Scale dataset cleanly to verify batch aggregate performance
    for (let i = 0; i < 1500; i += 1) {
      db.enquiries.push({
        id: `bulk-enq-${i}`,
        enquiry_no: `BMR-BULK-${i}`,
        customer_id: "c1",
        shop_id: "11111111-1111-4111-8111-111111111101",
        build_name: `Bulk Rig ${i}`,
        status: i % 3 === 0 ? "COMPLETED" : "NEW",
        compatibility_status: "COMPATIBLE",
        configuration_snapshot: { purpose: "GAMING" },
        last_shop_activity_at: null,
        created_at: "2026-12-10T10:00:00.000Z",
        updated_at: "2026-12-10T10:00:00.000Z",
        deleted_at: null,
      });
    }
    const adminClient = createPhase29Supabase(db);

    await expect(
      getAdminComprehensiveAnalytics(SHOP_OWNER, { range: "ALL" }, { adminClient, now }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      getAdminComprehensiveAnalytics(CUSTOMER, { range: "ALL" }, { adminClient, now }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      exportAdminReportCsv(SHOP_OWNER, "PLATFORM_OVERVIEW", { range: "ALL" }, { adminClient, now }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      listAdminAuditLogsFiltered(CUSTOMER, {}, { adminClient, now }),
    ).rejects.toMatchObject({ status: 403 });

    const startMs = performance.now();
    const res = await getAdminComprehensiveAnalytics(
      SUPER_ADMIN,
      { range: "ALL" },
      { adminClient, now },
    );
    const elapsedMs = performance.now() - startMs;

    expect(res.overview.platformStats.totalEnquiries).toBe(1504);
    expect(elapsedMs).toBeLessThan(500);
  });
});
