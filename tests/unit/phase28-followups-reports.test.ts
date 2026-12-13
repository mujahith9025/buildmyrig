import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  computeEffectiveFollowUpStatus,
  createFollowUpSchema,
  followUpActionSchema,
  followUpFilterSchema,
} from "@/lib/validation/follow-up";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { getAdminPlatformEnquiryAnalytics } from "@/services/admin.service";
import { getCustomerEnquiryDetail } from "@/services/enquiry.service";
import {
  classifyActivityVisibility,
  createShopFollowUp,
  generateShopInternalReminders,
  listShopFollowUps,
  performFollowUpAction,
} from "@/services/shop-followup.service";
import { getShopEnquiryDetail } from "@/services/shop-enquiry.service";
import {
  exportShopEnquiriesCsv,
  getShopReportsAnalytics,
  resolveReportDateWindow,
} from "@/services/shop-reports.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";

const SUPER_ADMIN: AuthenticatedContext = {
  userId: "99990000-0000-4000-8000-000000000001",
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Platform Admin",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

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

const SHOP_A_OWNER: AuthenticatedContext = {
  userId: "55555555-5555-4555-8555-555555555501",
  email: "ownerA@alphapc.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Rohan Owner",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_A_MANAGER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "55555555-5555-4555-8555-555555555502",
  email: "managerA@alphapc.in",
  fullName: "Meera Manager",
  shopMemberRole: "MANAGER",
};

const SHOP_A_STAFF: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "55555555-5555-4555-8555-555555555503",
  email: "staffA@alphapc.in",
  fullName: "Kabir Staff",
  shopMemberRole: "STAFF",
};

const SHOP_B_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "66666666-6666-4666-8666-666666666601",
  email: "ownerB@zenithpc.in",
  fullName: "Zenith Owner",
  shopId: SHOP_B_ID,
};

const ENQ_A1_ID = "eeeeeeee-1111-4111-8111-111111111101";
const ENQ_A2_ID = "eeeeeeee-1111-4111-8111-111111111102";
const ENQ_A3_ID = "eeeeeeee-1111-4111-8111-111111111103";
const ENQ_B1_ID = "eeeeeeee-1111-4111-8111-111111111104";

interface MockDbState {
  profiles: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  shop_members: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_items: Array<Record<string, unknown>>;
  enquiry_status_history: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  enquiry_internal_notes: Array<Record<string, unknown>>;
  enquiry_follow_ups: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase28Supabase(state: MockDbState): SupabaseClient<Database> {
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

function seedPhase28Db(): MockDbState {
  // Anchor fixed timestamps around 2026-12-12T12:00:00.000Z
  return {
    profiles: [
      { id: CUST_A_ID, full_name: "Aarav Verma", role: "CUSTOMER" },
      { id: SHOP_A_OWNER.userId, full_name: "Rohan Owner", role: "SHOP_OWNER" },
      { id: SHOP_A_MANAGER.userId, full_name: "Meera Manager", role: "SHOP_OWNER" },
      { id: SHOP_A_STAFF.userId, full_name: "Kabir Staff", role: "SHOP_OWNER" },
      { id: SHOP_B_OWNER.userId, full_name: "Zenith Owner", role: "SHOP_OWNER" },
    ],
    shops: [
      {
        id: SHOP_A_ID,
        owner_user_id: SHOP_A_OWNER.userId,
        slug: "alpha-pc",
        name: "Alpha PC Builders",
        city: "Bengaluru",
        state: "Karnataka",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: SHOP_B_ID,
        owner_user_id: SHOP_B_OWNER.userId,
        slug: "zenith-pc",
        name: "Zenith PC Mumbai",
        city: "Mumbai",
        state: "Maharashtra",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    shop_members: [
      {
        shop_id: SHOP_A_ID,
        user_id: SHOP_A_MANAGER.userId,
        member_role: "MANAGER",
        is_active: true,
      },
      { shop_id: SHOP_A_ID, user_id: SHOP_A_STAFF.userId, member_role: "STAFF", is_active: true },
      { shop_id: SHOP_B_ID, user_id: SHOP_B_OWNER.userId, member_role: "OWNER", is_active: true },
    ],
    components: [],
    shop_components: [],
    enquiries: [
      {
        id: ENQ_A1_ID,
        enquiry_no: "BMR-ENQ-2026-ALPHA1",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        build_id: null,
        build_name: "=SUM(1,1) Malicious Rig",
        build_hash: "h1",
        status: "QUOTATION_SHARED",
        version: 2,
        customer_contact_snapshot: {
          fullName: "Aarav Verma",
          phone: "+919876543210",
          email: "aarav@buildmyrig.in",
          city: "Bengaluru",
          pincode: "560002",
        },
        customer_requirements: {},
        configuration_snapshot: {
          compatibility: { missingSpecGaps: [], needsReviewCount: 0, incompatibleCount: 0 },
        },
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 420,
        recommended_psu_watts: 650,
        quotation_shared_at: "2026-12-05T10:00:00.000Z", // > 5 days open -> pending decision reminder
        last_shop_activity_at: "2026-12-05T10:00:00.000Z",
        submitted_at: "2026-12-04T10:00:00.000Z",
        created_at: "2026-12-04T10:00:00.000Z", // > 7 days old -> GT_7_DAYS bucket
        updated_at: "2026-12-05T10:00:00.000Z",
        deleted_at: null,
      },
      {
        id: ENQ_A2_ID,
        enquiry_no: "BMR-ENQ-2026-ALPHA2",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        build_id: null,
        build_name: "4K Workstation",
        build_hash: "h2",
        status: "COMPLETED",
        version: 4,
        customer_contact_snapshot: {
          fullName: "Aarav Verma",
          phone: "+919876543210",
          email: "aarav@buildmyrig.in",
          city: "Bengaluru",
          pincode: "560002",
        },
        customer_requirements: {},
        configuration_snapshot: {},
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 500,
        recommended_psu_watts: 750,
        submitted_at: "2026-12-10T08:00:00.000Z",
        created_at: "2026-12-10T08:00:00.000Z",
        updated_at: "2026-12-11T09:00:00.000Z",
        deleted_at: null,
      },
      {
        id: ENQ_A3_ID,
        enquiry_no: "BMR-ENQ-2026-ALPHA3",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        build_id: null,
        build_name: "Budget Dev PC",
        build_hash: "h3",
        status: "NEW",
        version: 1,
        customer_contact_snapshot: {
          fullName: "Aarav Verma",
          phone: "+919876543210",
          email: "aarav@buildmyrig.in",
          city: "Bengaluru",
          pincode: "560002",
        },
        customer_requirements: {},
        configuration_snapshot: {},
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 250,
        recommended_psu_watts: 450,
        submitted_at: "2026-12-08T10:00:00.000Z", // 4 days old, inactive > 72h
        created_at: "2026-12-08T10:00:00.000Z",
        updated_at: "2026-12-08T10:00:00.000Z",
        deleted_at: null,
      },
      {
        id: ENQ_B1_ID,
        enquiry_no: "BMR-ENQ-2026-ZEN01",
        customer_id: CUST_A_ID,
        shop_id: SHOP_B_ID,
        build_id: null,
        build_name: "Shop B Confidential Build",
        build_hash: "hb",
        status: "CANCELLED",
        version: 2,
        customer_contact_snapshot: {
          fullName: "Aarav Verma",
          phone: "+919876543210",
          email: "aarav@buildmyrig.in",
          city: "Mumbai",
          pincode: "400001",
        },
        customer_requirements: {},
        configuration_snapshot: {},
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 350,
        recommended_psu_watts: 550,
        submitted_at: "2026-12-11T10:00:00.000Z",
        created_at: "2026-12-11T10:00:00.000Z",
        updated_at: "2026-12-11T12:00:00.000Z",
        deleted_at: null,
      },
    ],
    enquiry_items: [],
    enquiry_status_history: [],
    enquiry_activities: [
      {
        id: "aaaaaaaa-0000-4000-8000-000000000001",
        enquiry_id: ENQ_A1_ID,
        activity_type: "ENQUIRY_CREATED",
        actor_user_id: CUST_A_ID,
        actor_role: "CUSTOMER",
        visibility_level: "CUSTOMER_VISIBLE",
        description: "Enquiry submitted.",
        metadata: {},
        created_at: "2026-12-04T10:00:00.000Z",
      },
      {
        id: "aaaaaaaa-0000-4000-8000-000000000002",
        enquiry_id: ENQ_A1_ID,
        activity_type: "SHOP_COMMUNICATION_LOGGED",
        actor_user_id: SHOP_A_OWNER.userId,
        actor_role: "SHOP_OWNER",
        visibility_level: "INTERNAL",
        description: "Shop called customer after 4 hours.",
        metadata: { channel: "PHONE_CALL" },
        created_at: "2026-12-04T14:00:00.000Z", // +4 hours first response!
      },
      {
        id: "aaaaaaaa-0000-4000-8000-000000000003",
        enquiry_id: ENQ_A2_ID,
        activity_type: "SHOP_STATUS_UPDATED",
        actor_user_id: SHOP_A_OWNER.userId,
        actor_role: "SHOP_OWNER",
        visibility_level: "CUSTOMER_VISIBLE",
        description: "Moved to Contacted after 2 hours.",
        metadata: { toStatus: "CONTACTED" },
        created_at: "2026-12-10T10:00:00.000Z", // +2 hours first response!
      },
    ],
    enquiry_internal_notes: [],
    enquiry_follow_ups: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("Phase 28: Follow-Up Management, Reminders, Visibility & Shop/Admin Analytics", () => {
  it("supports follow-up scheduling, overdue/due-today calculation, assignee filtering, editing, rescheduling, completion, cancellation, and customer privacy separation", async () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const db = seedPhase28Db();
    const supabase = createPhase28Supabase(db);

    // Pure status computation never auto-completes past-due follow-ups
    expect(computeEffectiveFollowUpStatus("PENDING", "2026-12-11T09:00:00.000Z", now)).toBe(
      "OVERDUE",
    );
    expect(computeEffectiveFollowUpStatus("PENDING", "2026-12-12T15:00:00.000Z", now)).toBe(
      "DUE_TODAY",
    );
    expect(computeEffectiveFollowUpStatus("PENDING", "2026-12-15T10:00:00.000Z", now)).toBe(
      "PENDING",
    );

    // Cross-shop assignment rejected cleanly
    await expect(
      createShopFollowUp(
        SHOP_A_OWNER,
        createFollowUpSchema.parse({
          enquiryId: ENQ_A1_ID,
          followUpType: "CALL_CUSTOMER",
          scheduledFor: "2026-12-12T15:00:00.000Z",
          assignedToUserId: SHOP_B_OWNER.userId,
        }),
        { supabase, now },
      ),
    ).rejects.toMatchObject({ status: 403 });

    // Create 1 OVERDUE follow-up assigned to Staff, 1 DUE_TODAY Quotation follow-up assigned to Manager
    const fuOverdue = await createShopFollowUp(
      SHOP_A_OWNER,
      createFollowUpSchema.parse({
        enquiryId: ENQ_A1_ID,
        followUpType: "CALL_CUSTOMER",
        scheduledFor: "2026-12-11T09:00:00.000Z",
        assignedToUserId: SHOP_A_STAFF.userId,
        priority: "HIGH",
        note: "Confirm motherboard option",
      }),
      { supabase, now },
    );
    expect(fuOverdue.effectiveStatus).toBe("OVERDUE");

    const fuToday = await createShopFollowUp(
      SHOP_A_OWNER,
      createFollowUpSchema.parse({
        enquiryId: ENQ_A3_ID,
        followUpType: "FOLLOW_UP_ON_QUOTATION",
        scheduledFor: "2026-12-12T16:00:00.000Z",
        assignedToUserId: SHOP_A_MANAGER.userId,
        priority: "URGENT",
      }),
      { supabase, now },
    );
    expect(fuToday.effectiveStatus).toBe("DUE_TODAY");

    // Assigned-to-me filter for Staff sees only Staff's overdue item
    const staffDash = await listShopFollowUps(
      SHOP_A_STAFF,
      followUpFilterSchema.parse({ assignedTo: "ME" }),
      { supabase, now },
    );
    expect(staffDash.items).toHaveLength(1);
    expect(staffDash.items[0]?.id).toBe(fuOverdue.id);
    expect(staffDash.counts.overdue).toBe(1);
    expect(staffDash.counts.dueToday).toBe(1);

    // Edit note -> Complete with outcome -> Reschedule other -> Cancel requires reason
    await performFollowUpAction(
      SHOP_A_STAFF,
      fuOverdue.id,
      followUpActionSchema.parse({ action: "UPDATE_NOTE", note: "Updated call script note" }),
      { supabase, now },
    );
    const completed = await performFollowUpAction(
      SHOP_A_STAFF,
      fuOverdue.id,
      followUpActionSchema.parse({
        action: "COMPLETE",
        outcomeNote: "Customer wants B650M WiFi instead",
      }),
      { supabase, now },
    );
    expect(completed.storedStatus).toBe("COMPLETED");
    expect(completed.completedAt).toBeTruthy();
    expect(completed.outcomeNote).toBe("Customer wants B650M WiFi instead");

    const rescheduled = await performFollowUpAction(
      SHOP_A_MANAGER,
      fuToday.id,
      followUpActionSchema.parse({
        action: "RESCHEDULE",
        scheduledFor: "2026-12-14T11:00:00.000Z",
      }),
      { supabase, now },
    );
    expect(rescheduled.effectiveStatus).toBe("PENDING");

    await expect(
      performFollowUpAction(
        SHOP_A_MANAGER,
        fuToday.id,
        followUpActionSchema.parse({ action: "CANCEL", reason: "No" }),
        { supabase, now },
      ),
    ).rejects.toMatchObject({ status: 400 });

    const cancelled = await performFollowUpAction(
      SHOP_A_MANAGER,
      fuToday.id,
      followUpActionSchema.parse({ action: "CANCEL", reason: "Customer called first" }),
      { supabase, now },
    );
    expect(cancelled.storedStatus).toBe("CANCELLED");

    // Verify activity visibility separation: shop detail marks them INTERNAL; customer view excludes ALL of them!
    expect(classifyActivityVisibility("SHOP_FOLLOW_UP_CREATED")).toBe("INTERNAL");
    const shopDetail = await getShopEnquiryDetail(SHOP_A_OWNER, ENQ_A1_ID, { supabase });
    const createdAct = shopDetail.activities.find(
      (a) => a.activityType === "SHOP_FOLLOW_UP_CREATED",
    );
    expect(createdAct?.visibilityLevel).toBe("INTERNAL");

    const customerDetail = await getCustomerEnquiryDetail(CUST_A, ENQ_A1_ID, { supabase });
    expect(
      customerDetail.activities.some((a) => a.activityType.startsWith("SHOP_FOLLOW_UP_")),
    ).toBe(false);
    expect(JSON.stringify(customerDetail)).not.toContain("Customer wants B650M WiFi instead");
  });

  it("generates deduplicated internal shop reminders without contacting customers", async () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const db = seedPhase28Db();
    const supabase = createPhase28Supabase(db);

    await createShopFollowUp(
      SHOP_A_OWNER,
      createFollowUpSchema.parse({
        enquiryId: ENQ_A1_ID,
        followUpType: "CALL_CUSTOMER",
        scheduledFor: "2026-12-11T09:00:00.000Z", // OVERDUE
        assignedToUserId: SHOP_A_OWNER.userId,
      }),
      { supabase, now },
    );
    await createShopFollowUp(
      SHOP_A_OWNER,
      createFollowUpSchema.parse({
        enquiryId: ENQ_A1_ID,
        followUpType: "WHATSAPP_FOLLOW_UP",
        scheduledFor: "2026-12-12T17:00:00.000Z", // DUE_TODAY
        assignedToUserId: SHOP_A_OWNER.userId,
      }),
      { supabase, now },
    );

    const summary = await generateShopInternalReminders(SHOP_A_OWNER, {
      supabase,
      adminClient: supabase,
      now,
    });
    expect(summary.overdueCount).toBe(1);
    expect(summary.dueTodayCount).toBe(1);
    expect(summary.inactiveEnquiryCount).toBe(1); // ENQ_A3 inactive > 72h
    expect(summary.pendingDecisionCount).toBe(1); // ENQ_A1 QUOTATION_SHARED > 5d
    expect(summary.generatedCount).toBe(4);
    expect(db.notifications.every((n) => n.target_role === "SHOP_OWNER")).toBe(true);

    // Repeat call same day suppresses duplicates cleanly
    const secondRun = await generateShopInternalReminders(SHOP_A_OWNER, {
      supabase,
      adminClient: supabase,
      now,
    });
    expect(secondRun.generatedCount).toBe(0);
  });

  it("calculates real conversion metrics, response time, aging, CSV export sanitization, and enforces RBAC + cross-shop isolation + Super Admin analytics", async () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const db = seedPhase28Db();
    const supabase = createPhase28Supabase(db);

    // Date validation rejects reversed custom window
    expect(() => resolveReportDateWindow("CUSTOM", "2026-12-12", "2026-12-01", now)).toThrow();

    // Staff cannot view Shop Analytics or export CSV
    await expect(
      getShopReportsAnalytics(SHOP_A_STAFF, { range: "ALL" }, { supabase, now }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      exportShopEnquiriesCsv(SHOP_A_STAFF, { range: "ALL" }, { supabase, now }),
    ).rejects.toMatchObject({ status: 403 });

    // Owner/Manager analytics use ONLY Shop A's 3 enquiries (excluding Shop B!)
    const reportA = await getShopReportsAnalytics(
      SHOP_A_MANAGER,
      { range: "ALL" },
      { supabase, now },
    );
    expect(reportA.counts.totalEnquiries).toBe(3);
    expect(reportA.counts.completedCount).toBe(1);
    expect(reportA.metrics.conversionRatePct).toBe(33.3); // 1 / 3 = 33.3%
    expect(reportA.metrics.completionRatePct).toBe(100); // 1 / 1 = 100%
    expect(reportA.metrics.avgResponseHours).toBe(3); // mean of 4h and 2h = 3h
    expect(reportA.metrics.responseSampleSize).toBe(2);
    expect(reportA.agingBuckets.find((b) => b.key === "GT_7_DAYS")?.count).toBe(1); // ENQ_A1 (8 days)
    expect(reportA.agingBuckets.find((b) => b.key === "DAYS_4_TO_7")?.count).toBe(1); // ENQ_A3 (4 days)
    expect(reportA.stalledEnquiries.map((s) => s.id)).toEqual([ENQ_A1_ID, ENQ_A3_ID]);

    // When a shop has zero recorded contact timestamps, avgResponseHours returns null (never invented!)
    const reportB = await getShopReportsAnalytics(
      SHOP_B_OWNER,
      { range: "ALL" },
      { supabase, now },
    );
    expect(reportB.counts.totalEnquiries).toBe(1);
    expect(reportB.metrics.avgResponseHours).toBeNull();
    expect(reportB.metrics.responseSampleSize).toBe(0);

    // CSV export scopes to Shop A only, omits PII & prices, neutralizes CSV formula injection (=SUM...)
    const csvRes = await exportShopEnquiriesCsv(SHOP_A_OWNER, { range: "ALL" }, { supabase, now });
    expect(csvRes.rowCount).toBe(3);
    expect(csvRes.csv).toContain("'=SUM(1,1) Malicious Rig");
    expect(csvRes.csv).not.toContain("+919876543210");
    expect(csvRes.csv).not.toContain("aarav@buildmyrig.in");
    expect(csvRes.csv).not.toContain("BMR-ENQ-2026-ZEN01"); // Never exports Shop B!
    expect(db.audit_logs.some((l) => l.action === "SHOP_REPORT_EXPORTED")).toBe(true);

    // Cross-shop isolation: Shop B owner cannot touch Shop A follow-ups
    const fuA = await createShopFollowUp(
      SHOP_A_OWNER,
      createFollowUpSchema.parse({
        enquiryId: ENQ_A1_ID,
        followUpType: "OTHER",
        scheduledFor: "2026-12-13T10:00:00.000Z",
      }),
      { supabase, now },
    );
    await expect(
      performFollowUpAction(
        SHOP_B_OWNER,
        fuA.id,
        followUpActionSchema.parse({ action: "COMPLETE" }),
        { supabase, now },
      ),
    ).rejects.toMatchObject({ status: 404 });

    // Super Admin platform analytics access enforced; Shop Owner/Customer blocked with 403
    await expect(
      getAdminPlatformEnquiryAnalytics(
        SHOP_A_OWNER,
        { range: "ALL" },
        { adminClient: supabase, now },
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      getAdminPlatformEnquiryAnalytics(CUST_A, { range: "ALL" }, { adminClient: supabase, now }),
    ).rejects.toMatchObject({ status: 403 });

    const adminStats = await getAdminPlatformEnquiryAnalytics(
      SUPER_ADMIN,
      { range: "ALL" },
      { adminClient: supabase, now },
    );
    expect(adminStats.platformTotals.totalEnquiries).toBe(4);
    expect(adminStats.platformTotals.activeShopsWithEnquiries).toBe(2);
    expect(findForbiddenCommercialKeys(adminStats)).toEqual([]);
  });
});
