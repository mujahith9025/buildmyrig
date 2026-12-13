import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { hasShopPermission } from "@/lib/auth/permissions";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import {
  adminModerateReviewSchema,
  assessReviewAbuseSignals,
  createReviewSchema,
  isEnquiryEligibleForReview,
  sanitizeAndGuardShopResponseText,
} from "@/lib/validation/reviews";
import {
  computePublicRatingSummary,
  editCustomerReview,
  flagShopReview,
  getCustomerReviewEligibilityForEnquiry,
  getPublicShopReviewsSummary,
  listAdminReviewsForModeration,
  listCustomerOwnReviews,
  listShopReviewsForOwner,
  maskReviewerName,
  moderateReviewAsAdmin,
  requestModerationReconsideration,
  submitCustomerReview,
  upsertShopReviewResponse,
} from "@/services/review.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CUST_B_ID = "aaaa1111-1111-4111-8111-111111111112";
const ENQ_COMPLETED_A = "eeeeeeee-1111-4111-8111-111111111101";
const ENQ_COMPLETED_A2 = "eeeeeeee-1111-4111-8111-111111111102";
const ENQ_PENDING_A = "eeeeeeee-1111-4111-8111-111111111103";
const ENQ_COMPLETED_B = "eeeeeeee-1111-4111-8111-111111111104";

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

const CUST_B: AuthenticatedContext = {
  ...CUST_A,
  userId: CUST_B_ID,
  email: "priya@buildmyrig.in",
  fullName: "Priya Nair",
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
  enquiries: Array<Record<string, unknown>>;
  shop_reviews: Array<Record<string, unknown>>;
  shop_review_responses: Array<Record<string, unknown>>;
  shop_review_reports: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase33Supabase(state: MockDbState): SupabaseClient<Database> {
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
          id: `88888888-8888-4888-8888-${String(++seq).padStart(12, "0")}`,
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
          error: res.data[0] ? null : { message: "Not found" },
        };
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: null };
      },
      then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
        execute().then(onFulfilled, onRejected),
    };

    return chain;
  }

  return {
    from: (table: keyof MockDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedBaseState(): MockDbState {
  return {
    profiles: [
      { id: CUST_A_ID, full_name: "Aarav Verma", email: "aarav@buildmyrig.in", role: "CUSTOMER" },
      { id: CUST_B_ID, full_name: "Priya Nair", email: "priya@buildmyrig.in", role: "CUSTOMER" },
    ],
    shops: [
      {
        id: SHOP_A_ID,
        name: "Alpha PC Works",
        slug: "alpha-pc-works",
        owner_user_id: SHOP_A_OWNER.userId,
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: SHOP_B_ID,
        name: "Zenith Systems",
        slug: "zenith-systems",
        owner_user_id: SHOP_B_OWNER.userId,
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    enquiries: [
      {
        id: ENQ_COMPLETED_A,
        enquiry_no: "BMR-2026-000101",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        status: "COMPLETED",
        deleted_at: null,
      },
      {
        id: ENQ_COMPLETED_A2,
        enquiry_no: "BMR-2026-000102",
        customer_id: CUST_B_ID,
        shop_id: SHOP_A_ID,
        status: "COMPLETED",
        deleted_at: null,
      },
      {
        id: ENQ_PENDING_A,
        enquiry_no: "BMR-2026-000103",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        status: "UNDER_DISCUSSION",
        deleted_at: null,
      },
      {
        id: ENQ_COMPLETED_B,
        enquiry_no: "BMR-2026-000104",
        customer_id: CUST_A_ID,
        shop_id: SHOP_B_ID,
        status: "COMPLETED",
        deleted_at: null,
      },
    ],
    shop_reviews: [],
    shop_review_responses: [],
    shop_review_reports: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("BuildMyRig Phase 33 Customer Reviews, Ratings & Shop Reputation Management", () => {
  it("enforces completed-enquiry review eligibility and rejects incomplete or non-owned enquiries", async () => {
    const state = seedBaseState();
    const adminClient = createPhase33Supabase(state);

    expect(isEnquiryEligibleForReview("COMPLETED")).toBe(true);
    expect(isEnquiryEligibleForReview("NEW")).toBe(false);
    expect(isEnquiryEligibleForReview("CANCELLED")).toBe(false);

    const eligOk = await getCustomerReviewEligibilityForEnquiry(CUST_A, ENQ_COMPLETED_A, {
      adminClient,
    });
    expect(eligOk.eligible).toBe(true);

    const eligPending = await getCustomerReviewEligibilityForEnquiry(CUST_A, ENQ_PENDING_A, {
      adminClient,
    });
    expect(eligPending.eligible).toBe(false);

    await expect(
      submitCustomerReview(
        CUST_A,
        {
          enquiryId: ENQ_PENDING_A,
          shopId: SHOP_A_ID,
          overallRating: 5,
          reviewText: "Trying to review an enquiry before completion.",
        },
        { adminClient },
      ),
    ).rejects.toThrow(/COMPLETED/);

    await expect(
      submitCustomerReview(
        CUST_B,
        {
          enquiryId: ENQ_COMPLETED_A,
          shopId: SHOP_A_ID,
          overallRating: 5,
          reviewText: "Attempting to review another user's enquiry.",
        },
        { adminClient },
      ),
    ).rejects.toThrow(/own completed enquiry/);
  });

  it("prevents duplicate reviews per completed enquiry and validates 1–5 ratings", async () => {
    const state = seedBaseState();
    const adminClient = createPhase33Supabase(state);

    expect(() =>
      createReviewSchema.parse({
        enquiryId: ENQ_COMPLETED_A,
        shopId: SHOP_A_ID,
        overallRating: 6,
        reviewText: "Invalid out of bounds star rating test.",
      }),
    ).toThrow();

    const first = await submitCustomerReview(
      CUST_A,
      {
        enquiryId: ENQ_COMPLETED_A,
        shopId: SHOP_A_ID,
        overallRating: 5,
        communicationRating: 5,
        availabilityRating: 4,
        serviceRating: 5,
        enquiryHandlingRating: 5,
        title: "Clean workstation guidance",
        reviewText: "Very clear airflow and PSU guidance with prompt handover.",
      },
      { adminClient },
    );
    expect(first.status).toBe("PENDING_MODERATION");

    await expect(
      submitCustomerReview(
        CUST_A,
        {
          enquiryId: ENQ_COMPLETED_A,
          shopId: SHOP_A_ID,
          overallRating: 4,
          reviewText: "Duplicate review attempt for the same enquiry.",
        },
        { adminClient },
      ),
    ).rejects.toThrow(/already been submitted/);
  });

  it("excludes pending, rejected, hidden, and flagged reviews from public average ratings and masks customer PII", async () => {
    const state = seedBaseState();
    const adminClient = createPhase33Supabase(state);

    const rev1 = await submitCustomerReview(
      CUST_A,
      {
        enquiryId: ENQ_COMPLETED_A,
        shopId: SHOP_A_ID,
        overallRating: 5,
        reviewText: "Excellent assembly quality and transparent component availability.",
      },
      { adminClient },
    );

    const rev2 = await submitCustomerReview(
      CUST_B,
      {
        enquiryId: ENQ_COMPLETED_A2,
        shopId: SHOP_A_ID,
        overallRating: 2,
        reviewText: "Had delays waiting for cabinet confirmation before pickup.",
      },
      { adminClient },
    );

    // Before moderation publishes any review, public average must remain null and count 0
    const beforePub = await getPublicShopReviewsSummary(SHOP_A_ID, {}, { adminClient });
    expect(beforePub.summary.publishedReviewCount).toBe(0);
    expect(beforePub.summary.averageRating).toBeNull();

    // Publish both (including honest 2-star negative review!)
    await moderateReviewAsAdmin(
      SUPER_ADMIN,
      rev1.id,
      { action: "PUBLISH", reason: "Verified genuine review" },
      { adminClient },
    );
    await moderateReviewAsAdmin(
      SUPER_ADMIN,
      rev2.id,
      { action: "PUBLISH", reason: "Honest negative feedback verified" },
      { adminClient },
    );

    const afterPub = await getPublicShopReviewsSummary(SHOP_A_ID, {}, { adminClient });
    expect(afterPub.summary.publishedReviewCount).toBe(2);
    expect(afterPub.summary.averageRating).toBe(3.5);
    expect(afterPub.summary.distribution).toEqual({ 5: 1, 4: 0, 3: 0, 2: 1, 1: 0 });
    expect(afterPub.reviews.map((r) => r.reviewerDisplayName)).toContain("Aarav V.");
    expect(maskReviewerName("Priya Nair")).toBe("Priya N.");
    expect(findForbiddenCommercialKeys(afterPub)).toEqual([]);

    // Customer email/phone/raw moderation notes must never appear on public payload
    const serialized = JSON.stringify(afterPub);
    expect(serialized).not.toContain("aarav@buildmyrig.in");
    expect(serialized).not.toContain("Honest negative feedback verified");

    // Hide rev2 -> rating returns to 5.0 with count 1
    await moderateReviewAsAdmin(
      SUPER_ADMIN,
      rev2.id,
      { action: "HIDE", reason: "Temporarily hidden during dispute" },
      { adminClient },
    );
    const afterHide = await getPublicShopReviewsSummary(SHOP_A_ID, {}, { adminClient });
    expect(afterHide.summary.publishedReviewCount).toBe(1);
    expect(afterHide.summary.averageRating).toBe(5);
    expect(computePublicRatingSummary([]).averageRating).toBeNull();
  });

  it("supports customer review editing back to moderation and reconsideration on rejected reviews", async () => {
    const state = seedBaseState();
    const adminClient = createPhase33Supabase(state);

    const rev = await submitCustomerReview(
      CUST_A,
      {
        enquiryId: ENQ_COMPLETED_A,
        shopId: SHOP_A_ID,
        overallRating: 4,
        reviewText: "Good motherboard guidance during our enquiry call.",
      },
      { adminClient },
    );
    await moderateReviewAsAdmin(SUPER_ADMIN, rev.id, { action: "PUBLISH" }, { adminClient });

    const edited = await editCustomerReview(
      CUST_A,
      rev.id,
      {
        overallRating: 5,
        reviewText: "Updated after one month: thermals and airflow remain rock solid.",
      },
      { adminClient },
    );
    expect(edited.editCount).toBe(1);
    expect(edited.status).toBe("PENDING_MODERATION");

    // Moderation rejection requires reason & customer notification must not leak internal reason
    expect(() => adminModerateReviewSchema.parse({ action: "REJECT", reason: "" })).toThrow();

    await moderateReviewAsAdmin(
      SUPER_ADMIN,
      rev.id,
      { action: "REJECT", reason: "Internal moderator confidential flag #44" },
      { adminClient },
    );

    const custNotifs = state.notifications.filter((n) => n.user_id === CUST_A_ID);
    expect(JSON.stringify(custNotifs)).not.toContain("confidential flag #44");

    const recon = await requestModerationReconsideration(
      CUST_A,
      rev.id,
      "Please reconsider, this is my honest long-term follow-up experience.",
      { adminClient },
    );
    expect(recon.submitted).toBe(true);
    expect(state.shop_review_reports.length).toBe(1);

    const ownList = await listCustomerOwnReviews(CUST_A, { adminClient });
    expect(ownList[0]?.canRequestReconsideration).toBe(true);
  });

  it("enforces shop-owner response rules, PII protection, flagging without self-deletion, and cross-shop isolation", async () => {
    const state = seedBaseState();
    const adminClient = createPhase33Supabase(state);

    expect(hasShopPermission(SHOP_A_OWNER.shopMemberRole, "SHOP_REVIEW_RESPOND")).toBe(true);
    expect(hasShopPermission(SHOP_A_STAFF.shopMemberRole, "SHOP_REVIEW_RESPOND")).toBe(false);
    expect(hasShopPermission(SHOP_A_STAFF.shopMemberRole, "SHOP_REVIEW_FLAG")).toBe(false);

    const revA = await submitCustomerReview(
      CUST_A,
      {
        enquiryId: ENQ_COMPLETED_A,
        shopId: SHOP_A_ID,
        overallRating: 3,
        reviewText: "Decent service overall though delivery timing slipped by one day.",
      },
      { adminClient },
    );
    await moderateReviewAsAdmin(SUPER_ADMIN, revA.id, { action: "PUBLISH" }, { adminClient });

    // PII in public shop reply must be rejected
    expect(() =>
      sanitizeAndGuardShopResponseText("Please call +91 9876543210 or email foo@bar.com."),
    ).toThrow(/must not include personal phone numbers or email/i);

    const resp = await upsertShopReviewResponse(
      SHOP_A_OWNER,
      revA.id,
      { responseText: "Thank you for the feedback, we are improving courier handoff alerts." },
      { adminClient },
    );
    expect(resp.responseText).toContain("Thank you");

    // Cross-shop isolation: Shop B cannot view, respond to, or flag Shop A reviews
    const shopBFeed = await listShopReviewsForOwner(SHOP_B_OWNER, {}, { adminClient });
    expect(shopBFeed.reviews).toEqual([]);

    await expect(
      upsertShopReviewResponse(
        SHOP_B_OWNER,
        revA.id,
        { responseText: "Cross shop hijack response." },
        { adminClient },
      ),
    ).rejects.toThrow(/another shop/);

    await expect(
      flagShopReview(
        SHOP_B_OWNER,
        revA.id,
        { reasonCategory: "SPAM", details: "Attempted cross-shop abuse report." },
        { adminClient },
      ),
    ).rejects.toThrow(/own shop/);

    // Shop A flags review -> status routes to FLAGGED for Super Admin rather than deleting review
    const flagged = await flagShopReview(
      SHOP_A_OWNER,
      revA.id,
      { reasonCategory: "FAKE_INTERACTION", details: "Requesting moderation verification." },
      { adminClient },
    );
    expect(flagged.status).toBe("FLAGGED");

    const adminQueue = await listAdminReviewsForModeration(
      SUPER_ADMIN,
      { status: "FLAGGED" },
      {
        adminClient,
      },
    );
    expect(adminQueue.reviews.length).toBe(1);
    expect(adminQueue.analytics.counts.openReportsCount).toBe(1);
    expect(state.audit_logs.some((l) => l.action === "SHOP_REVIEW_FLAGGED")).toBe(true);
  });

  it("screens malicious URLs or spam patterns into FLAGGED without leaking to public feeds", async () => {
    const state = seedBaseState();
    const adminClient = createPhase33Supabase(state);

    const signal = assessReviewAbuseSignals("Visit https://spam-deals.example.com right now!");
    expect(signal.flagged).toBe(true);

    const submitted = await submitCustomerReview(
      CUST_A,
      {
        enquiryId: ENQ_COMPLETED_B,
        shopId: SHOP_B_ID,
        overallRating: 1,
        reviewText: "Check https://phishing-link.click for cheap parts!",
      },
      { adminClient },
    );
    expect(submitted.status).toBe("FLAGGED");

    const pub = await getPublicShopReviewsSummary(SHOP_B_ID, {}, { adminClient });
    expect(pub.reviews).toEqual([]);
    expect(pub.summary.publishedReviewCount).toBe(0);
  });
});
