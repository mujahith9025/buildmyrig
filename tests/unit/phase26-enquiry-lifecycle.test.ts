import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  assertValidEnquiryStatusTransition,
  getPermittedNextStatusesForRole,
  resolveCustomerNotificationForStatus,
  validateEnquiryStatusTransition,
} from "@/lib/enquiry/status-transitions";
import {
  SHOP_COMMUNICATION_CHANNELS,
  shopEnquiryActionSchema,
} from "@/lib/validation/shop-enquiry";
import {
  CUSTOMER_HIDDEN_ACTIVITY_TYPES,
  getCustomerEnquiryDetail,
} from "@/services/enquiry.service";
import { getShopEnquiryDetail, performShopEnquiryAction } from "@/services/shop-enquiry.service";
import type { Database, EnquiryStatus } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const ENQ_ID = "eeeeeeee-1111-4111-8111-111111111101";
const COMP_CPU_ID = "33333333-3333-4333-8333-333333333301";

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

interface MockDbState {
  profiles: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_items: Array<Record<string, unknown>>;
  enquiry_status_history: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  enquiry_internal_notes: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase26Supabase(
  state: MockDbState,
  options?: { rpcError?: string },
): SupabaseClient<Database> {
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
    rpc: async () => ({
      data: null,
      error: {
        message: options?.rpcError ?? "function transition_shop_enquiry_atomic does not exist",
      },
    }),
  } as unknown as SupabaseClient<Database>;
}

function seedPhase26Db(initialStatus: EnquiryStatus = "NEW"): MockDbState {
  const now = "2026-12-12T08:00:00.000Z";
  return {
    profiles: [
      { id: CUST_A_ID, full_name: "Aarav Verma", role: "CUSTOMER" },
      { id: SHOP_A_OWNER.userId, full_name: "Rohan Owner", role: "SHOP_OWNER" },
      { id: SHOP_A_MANAGER.userId, full_name: "Meera Manager", role: "SHOP_OWNER" },
      { id: SHOP_A_STAFF.userId, full_name: "Kabir Staff", role: "SHOP_OWNER" },
    ],
    shops: [
      {
        id: SHOP_A_ID,
        name: "Alpha PC Builders",
        slug: "alpha-pc-bengaluru",
        city: "Bengaluru",
        state: "Karnataka",
        address_line_1: "100 SP Road",
        whatsapp_number: "+919800011122",
        show_whatsapp_publicly: true,
        contact_phone: "+919800011122",
        contact_email: "sales@alphapc.in",
        approval_status: "APPROVED",
        is_active: true,
      },
    ],
    components: [
      {
        id: COMP_CPU_ID,
        is_active: true,
        approval_status: "APPROVED",
      },
    ],
    shop_components: [
      {
        shop_id: SHOP_A_ID,
        component_id: COMP_CPU_ID,
        availability_status: "AVAILABLE",
        stock_status: "IN_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
      },
    ],
    enquiries: [
      {
        id: ENQ_ID,
        enquiry_no: "BMR-20261212-0001",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        build_id: null,
        build_name: "Studio 4K Rig",
        build_hash: "hash-01",
        status: initialStatus,
        version: 1,
        customer_contact_snapshot: {
          fullName: "Aarav Verma",
          phone: "+919876543210",
          email: "aarav@buildmyrig.in",
          city: "Bengaluru",
          pincode: "560002",
        },
        customer_requirements: {
          intendedUsage: "Video Editing",
          additionalNotes: "Need quiet airflow",
        },
        configuration_snapshot: {
          buildId: null,
          buildName: "Studio 4K Rig",
          purpose: "CONTENT_CREATION",
          shop: {
            id: SHOP_A_ID,
            name: "Alpha PC Builders",
            slug: "alpha-pc-bengaluru",
            city: "Bengaluru",
            state: "Karnataka",
          },
          compatibility: {
            overallStatus: "COMPATIBLE",
            estimatedLoadWatts: 420,
            recommendedPsuWatts: 650,
            needsReviewCount: 0,
            incompatibleCount: 0,
            missingSpecGaps: [],
          },
          items: [],
        },
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 420,
        recommended_psu_watts: 650,
        submitted_at: now,
        whatsapp_url_generated_at: now,
        whatsapp_opened_at: null,
        whatsapp_open_count: 0,
        customer_confirmed_sent_at: null,
        next_follow_up_at: null,
        last_shop_activity_at: null,
        quotation_shared_at: null,
        quotation_shared_by: null,
        quotation_ref: null,
        confirmed_at: null,
        confirmed_by: null,
        completed_at: null,
        completed_by: null,
        cancelled_at: null,
        cancelled_by: null,
        cancellation_reason: null,
        reopened_at: null,
        reopened_by: null,
        reopen_reason: null,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      },
    ],
    enquiry_items: [
      {
        id: "99999999-0000-4000-8000-000000000010",
        enquiry_id: ENQ_ID,
        category_id: "22222222-2222-4222-8222-222222222201",
        category_slug: "cpu",
        category_name: "Processor (CPU)",
        component_id: COMP_CPU_ID,
        sku_code: "CPU-7800X3D",
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        quantity: 1,
        availability_at_submit: "AVAILABLE",
        specs_snapshot: { socket: "AM5", tdpWatts: 120 },
        primary_image_url: null,
        created_at: now,
      },
    ],
    enquiry_status_history: [
      {
        id: "99999999-0000-4000-8000-000000000020",
        enquiry_id: ENQ_ID,
        from_status: null,
        to_status: initialStatus,
        changed_by_user_id: CUST_A_ID,
        change_reason: "Customer created enquiry.",
        created_at: now,
      },
    ],
    enquiry_activities: [
      {
        id: "99999999-0000-4000-8000-000000000030",
        enquiry_id: ENQ_ID,
        activity_type: "ENQUIRY_CREATED",
        actor_user_id: CUST_A_ID,
        actor_role: "CUSTOMER",
        description: "Enquiry submitted for Alpha PC Builders.",
        metadata: {},
        created_at: now,
      },
    ],
    enquiry_internal_notes: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("Phase 26: Enquiry Status Lifecycle, Transitions, Notes, Communication & Customer Isolation", () => {
  it("enforces pure state-machine transition rules, role boundaries, and cancellation/reopening reasons", () => {
    // Valid transitions
    expect(
      validateEnquiryStatusTransition({
        fromStatus: "NEW",
        toStatus: "CONTACTED",
        memberRole: "STAFF",
      }).permitted,
    ).toBe(true);

    expect(
      validateEnquiryStatusTransition({
        fromStatus: "UNDER_DISCUSSION",
        toStatus: "QUOTATION_SHARED",
        memberRole: "MANAGER",
      }).permitted,
    ).toBe(true);

    // Invalid skips must fail with permitted alternatives
    expect(() =>
      assertValidEnquiryStatusTransition({
        fromStatus: "NEW",
        toStatus: "COMPLETED",
        memberRole: "OWNER",
      }),
    ).toThrow(/Cannot jump directly/i);

    expect(() =>
      assertValidEnquiryStatusTransition({
        fromStatus: "COMPLETED",
        toStatus: "UNDER_DISCUSSION",
        memberRole: "OWNER",
      }),
    ).toThrow(/None \(Completed is a final state\)/i);

    // Staff cannot move to commercial/terminal or reopen
    expect(() =>
      assertValidEnquiryStatusTransition({
        fromStatus: "UNDER_DISCUSSION",
        toStatus: "QUOTATION_SHARED",
        memberRole: "STAFF",
      }),
    ).toThrow(/does not have permission/i);

    expect(getPermittedNextStatusesForRole("CANCELLED", "STAFF")).toEqual([]);
    expect(getPermittedNextStatusesForRole("CANCELLED", "OWNER")).toEqual(["UNDER_DISCUSSION"]);

    // Cancellation & reopening require >= 5 char reason
    expect(() =>
      assertValidEnquiryStatusTransition({
        fromStatus: "NEW",
        toStatus: "CANCELLED",
        reason: "no",
        memberRole: "OWNER",
      }),
    ).toThrow(/cancellation reason/i);

    expect(() =>
      assertValidEnquiryStatusTransition({
        fromStatus: "CANCELLED",
        toStatus: "UNDER_DISCUSSION",
        reason: "abc",
        memberRole: "OWNER",
      }),
    ).toThrow(/reopening reason/i);

    // Notifications omit private prices / internal quote numbers
    const qNotif = resolveCustomerNotificationForStatus({
      toStatus: "QUOTATION_SHARED",
      enquiryNo: "BMR-20261212-0001",
      buildName: "Studio 4K Rig",
      shopName: "Alpha PC Builders",
      isReopening: false,
    });
    expect(qNotif?.eventType).toBe("ENQUIRY_QUOTATION_SHARED");
    expect(qNotif?.body).not.toMatch(/₹|rs\.|\$/i);
  });

  it("executes full transactional lifecycle NEW -> CONTACTED -> UNDER_DISCUSSION -> QUOTATION_SHARED -> CONFIRMED -> COMPLETED with optimistic versioning and notifications", async () => {
    const db = seedPhase26Db("NEW");
    const supabase = createPhase26Supabase(db);

    const step1 = await performShopEnquiryAction(
      SHOP_A_STAFF,
      ENQ_ID,
      { action: "UPDATE_STATUS", toStatus: "CONTACTED", expectedVersion: 1 },
      { supabase, adminClient: supabase },
    );
    expect(step1.status).toBe("CONTACTED");
    expect(step1.version).toBe(2);

    // Stale optimistic lock rejected cleanly with 409
    await expect(
      performShopEnquiryAction(
        SHOP_A_OWNER,
        ENQ_ID,
        { action: "UPDATE_STATUS", toStatus: "UNDER_DISCUSSION", expectedVersion: 1 },
        { supabase, adminClient: supabase },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    const step2 = await performShopEnquiryAction(
      SHOP_A_STAFF,
      ENQ_ID,
      { action: "UPDATE_STATUS", toStatus: "UNDER_DISCUSSION", expectedVersion: 2 },
      { supabase, adminClient: supabase },
    );
    expect(step2.status).toBe("UNDER_DISCUSSION");
    expect(step2.version).toBe(3);

    const step3 = await performShopEnquiryAction(
      SHOP_A_MANAGER,
      ENQ_ID,
      {
        action: "UPDATE_STATUS",
        toStatus: "QUOTATION_SHARED",
        expectedVersion: 3,
        quotationRef: "QTN-ALPHA-404",
        reason: "Shared quotation over phone and WhatsApp",
      },
      { supabase, adminClient: supabase },
    );
    expect(step3.status).toBe("QUOTATION_SHARED");
    expect(step3.quotationRef).toBe("QTN-ALPHA-404");
    expect(step3.quotationSharedAt).toBeTruthy();

    const step4 = await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      { action: "UPDATE_STATUS", toStatus: "CONFIRMED", expectedVersion: 4 },
      { supabase, adminClient: supabase },
    );
    expect(step4.status).toBe("CONFIRMED");
    expect(step4.confirmedAt).toBeTruthy();

    const step5 = await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      { action: "UPDATE_STATUS", toStatus: "COMPLETED", expectedVersion: 5 },
      { supabase, adminClient: supabase },
    );
    expect(step5.status).toBe("COMPLETED");
    expect(step5.permittedNextStatuses).toEqual([]);
    expect(step5.statusHistory.length).toBe(6); // Initial NEW + 5 transitions
    expect(step5.statusHistory[1]?.changedByName).toBe("Kabir Staff");
    expect(step5.statusHistory[5]?.changedByName).toBe("Rohan Owner");

    // Verify customer notifications emitted without quote numbers or pricing
    expect(db.notifications.length).toBe(5);
    const quoteNotif = db.notifications.find((n) => n.event_type === "ENQUIRY_QUOTATION_SHARED");
    expect(quoteNotif).toBeTruthy();
    expect(JSON.stringify(quoteNotif)).not.toContain("QTN-ALPHA-404");
  });

  it("supports controlled Cancellation and Reopening while preserving history and detecting RPC conflicts", async () => {
    const db = seedPhase26Db("UNDER_DISCUSSION");
    const supabase = createPhase26Supabase(db);

    const cancelled = await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      {
        action: "UPDATE_STATUS",
        toStatus: "CANCELLED",
        expectedVersion: 1,
        reason: "Customer postponed PC build until next quarter",
      },
      { supabase, adminClient: supabase },
    );
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancellationReason).toBe("Customer postponed PC build until next quarter");
    expect(cancelled.cancelledAt).toBeTruthy();
    expect(db.enquiries).toHaveLength(1); // Never hard deleted

    // Staff cannot reopen cancelled enquiry
    await expect(
      performShopEnquiryAction(
        SHOP_A_STAFF,
        ENQ_ID,
        {
          action: "UPDATE_STATUS",
          toStatus: "UNDER_DISCUSSION",
          expectedVersion: 2,
          reason: "Customer asked to restart build",
        },
        { supabase, adminClient: supabase },
      ),
    ).rejects.toMatchObject({ status: 403 });

    const reopened = await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      {
        action: "UPDATE_STATUS",
        toStatus: "UNDER_DISCUSSION",
        expectedVersion: 2,
        reason: "Customer called back ready to proceed with updated GPU options",
      },
      { supabase, adminClient: supabase },
    );
    expect(reopened.status).toBe("UNDER_DISCUSSION");
    expect(reopened.reopenReason).toBe(
      "Customer called back ready to proceed with updated GPU options",
    );
    expect(reopened.statusHistory).toHaveLength(3);
    expect(reopened.activities.some((a) => a.activityType === "SHOP_ENQUIRY_REOPENED")).toBe(true);

    // Stale RPC exception surfaced cleanly as HTTP 409 CONFLICT
    const conflictClient = createPhase26Supabase(db, {
      rpcError: "CONFLICT_STALE_VERSION: Enquiry was updated concurrently by another user.",
    });
    await expect(
      performShopEnquiryAction(
        SHOP_A_OWNER,
        ENQ_ID,
        {
          action: "UPDATE_STATUS",
          toStatus: "QUOTATION_SHARED",
          expectedVersion: reopened.version,
        },
        { supabase: conflictClient, adminClient: conflictClient },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
  });

  it("enforces shop-isolated Internal Notes Create/Edit/Delete ownership rules and cross-shop isolation", async () => {
    const db = seedPhase26Db("CONTACTED");
    const supabase = createPhase26Supabase(db);

    // Owner adds note
    const afterOwnerNote = await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      {
        action: "ADD_NOTE",
        noteText: "Supplier confirmed Ryzen 7800X3D tray stock.",
        internalQuoteRef: "COST-SUP-99",
      },
      { supabase },
    );
    const ownerNoteId = afterOwnerNote.internalNotes[0]!.id;

    // Staff cannot edit or delete Owner's note
    await expect(
      performShopEnquiryAction(
        SHOP_A_STAFF,
        ENQ_ID,
        { action: "EDIT_NOTE", noteId: ownerNoteId, noteText: "Tampered by staff" },
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      performShopEnquiryAction(
        SHOP_A_STAFF,
        ENQ_ID,
        { action: "DELETE_NOTE", noteId: ownerNoteId },
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 403 });

    // Staff adds their own note and can edit/delete their own note
    const afterStaffNote = await performShopEnquiryAction(
      SHOP_A_STAFF,
      ENQ_ID,
      { action: "ADD_NOTE", noteText: "Customer prefers black mesh cabinet." },
      { supabase },
    );
    const staffNote = afterStaffNote.internalNotes.find(
      (n) => n.authorUserId === SHOP_A_STAFF.userId,
    )!;
    expect(staffNote.canEdit).toBe(true);
    expect(staffNote.canDelete).toBe(true);

    const afterStaffEdit = await performShopEnquiryAction(
      SHOP_A_STAFF,
      ENQ_ID,
      {
        action: "EDIT_NOTE",
        noteId: staffNote.id,
        noteText: "Customer confirmed white mesh cabinet.",
      },
      { supabase },
    );
    expect(afterStaffEdit.internalNotes.find((n) => n.id === staffNote.id)?.noteText).toBe(
      "Customer confirmed white mesh cabinet.",
    );

    // Manager can edit Owner's note or delete Staff's note
    const afterManagerDelete = await performShopEnquiryAction(
      SHOP_A_MANAGER,
      ENQ_ID,
      { action: "DELETE_NOTE", noteId: staffNote.id },
      { supabase },
    );
    expect(afterManagerDelete.internalNotes).toHaveLength(1);

    // Shop B owner cannot read or modify Shop A's enquiry or notes
    await expect(getShopEnquiryDetail(SHOP_B_OWNER, ENQ_ID, { supabase })).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      performShopEnquiryAction(
        SHOP_B_OWNER,
        ENQ_ID,
        { action: "EDIT_NOTE", noteId: ownerNoteId, noteText: "Cross-tenant hijack" },
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("logs all 6 communication channels, revalidates live stock without overwriting frozen snapshot, and filters private shop events from customer timeline", async () => {
    const db = seedPhase26Db("CONTACTED");
    const supabase = createPhase26Supabase(db);

    // Test every schema-supported communication channel
    for (const channel of SHOP_COMMUNICATION_CHANNELS) {
      const parsed = shopEnquiryActionSchema.safeParse({
        action: "LOG_COMMUNICATION",
        communicationChannel: channel,
        reason: `Outreach via ${channel}`,
      });
      expect(parsed.success).toBe(true);
      await performShopEnquiryAction(SHOP_A_MANAGER, ENQ_ID, parsed.data!, { supabase });
    }

    // Mutate shop live stock to OUT_OF_STOCK and revalidate snapshot
    db.shop_components[0]!.availability_status = "OUT_OF_STOCK";
    db.shop_components[0]!.stock_status = "OUT_OF_STOCK";

    const afterRevalidate = await performShopEnquiryAction(
      SHOP_A_MANAGER,
      ENQ_ID,
      { action: "REVALIDATE_AVAILABILITY" },
      { supabase },
    );
    expect(afterRevalidate.items[0]?.availabilityAtSubmit).toBe("AVAILABLE"); // Preserved
    expect(afterRevalidate.items[0]?.liveShopAvailability?.status).toBe("OUT_OF_STOCK");
    expect(afterRevalidate.items[0]?.liveShopAvailability?.selectable).toBe(false);

    // Add internal note and schedule follow-up
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      {
        action: "ADD_NOTE",
        noteText: "Internal margin margin-secret: 12% discount unavailable.",
        internalQuoteRef: "MARGIN-PRIVATE-01",
      },
      { supabase },
    );
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      { action: "SCHEDULE_FOLLOW_UP", nextFollowUpAt: "2026-12-20T10:00:00.000Z" },
      { supabase },
    );
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      ENQ_ID,
      { action: "UPDATE_STATUS", toStatus: "UNDER_DISCUSSION", expectedVersion: 1 },
      { supabase, adminClient: supabase },
    );

    // Customer inspection MUST exclude all private shop activities and internal notes
    const customerView = await getCustomerEnquiryDetail(CUST_A, ENQ_ID, { supabase });
    for (const act of customerView.activities) {
      expect(CUSTOMER_HIDDEN_ACTIVITY_TYPES.has(act.activityType)).toBe(false);
    }
    const serialized = JSON.stringify(customerView);
    expect(serialized).not.toContain("MARGIN-PRIVATE-01");
    expect(serialized).not.toContain("margin-secret");
    expect(serialized).not.toContain("SHOP_COMMUNICATION_LOGGED");
    expect(serialized).not.toContain("SHOP_AVAILABILITY_REVALIDATED");
    expect(serialized).not.toContain("SHOP_FOLLOW_UP_UPDATED");
    expect(customerView.activities.some((a) => a.activityType === "SHOP_STATUS_UPDATED")).toBe(
      true,
    );
  });
});
