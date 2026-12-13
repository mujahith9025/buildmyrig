import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission, hasShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { maskReviewerName } from "@/services/review.service";
import type { Database, EnquiryStatus } from "@/types/database.types";

export interface ShopCustomerRecordDto {
  customerId: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  totalEnquiries: number;
  completedEnquiries: number;
  activeEnquiries: number;
  latestEnquiryId: string;
  latestEnquiryNo: string;
  latestBuildName: string;
  latestStatus: EnquiryStatus;
  lastEnquiryAt: string;
  openFollowUpsCount: number;
}

export interface ShopCustomersListDto {
  shopId: string;
  canViewPii: boolean;
  totalCustomers: number;
  customers: ShopCustomerRecordDto[];
}

export async function listShopCustomersForOwner(
  context: AuthenticatedContext,
  deps?: { adminClient?: SupabaseClient<Database> },
): Promise<ShopCustomersListDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_VIEW");
  const canViewPii = hasShopPermission(scoped.shopMemberRole, "SHOP_ENQUIRY_CUSTOMER_PII_VIEW");
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { data: enquiries, error } = await admin
    .from("enquiries")
    .select("id, enquiry_no, customer_id, build_name, status, updated_at, created_at")
    .eq("shop_id", scoped.shopId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to query shop customer records.", 500);
  }

  const list = (enquiries ?? []).filter((e) => Boolean(e.customer_id));
  if (list.length === 0) {
    return {
      shopId: scoped.shopId,
      canViewPii,
      totalCustomers: 0,
      customers: [],
    };
  }

  const customerIds = Array.from(new Set(list.map((e) => e.customer_id)));

  const [profilesRes, followUpsRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, phone, default_city")
      .in("id", customerIds),
    admin
      .from("enquiry_follow_ups")
      .select("enquiry_id, status")
      .eq("shop_id", scoped.shopId)
      .eq("status", "PENDING"),
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const openFollowUpByEnq = new Map<string, number>();
  for (const fu of followUpsRes.data ?? []) {
    openFollowUpByEnq.set(fu.enquiry_id, (openFollowUpByEnq.get(fu.enquiry_id) ?? 0) + 1);
  }

  const grouped = new Map<
    string,
    {
      total: number;
      completed: number;
      active: number;
      openFollowUps: number;
      latest: (typeof list)[number];
    }
  >();

  for (const enq of list) {
    const existing = grouped.get(enq.customer_id);
    const isCompleted = enq.status === "COMPLETED";
    const isActive = enq.status !== "COMPLETED" && enq.status !== "CANCELLED";
    const fuCount = openFollowUpByEnq.get(enq.id) ?? 0;

    if (!existing) {
      grouped.set(enq.customer_id, {
        total: 1,
        completed: isCompleted ? 1 : 0,
        active: isActive ? 1 : 0,
        openFollowUps: fuCount,
        latest: enq,
      });
    } else {
      existing.total += 1;
      if (isCompleted) existing.completed += 1;
      if (isActive) existing.active += 1;
      existing.openFollowUps += fuCount;
      if (enq.updated_at > existing.latest.updated_at) {
        existing.latest = enq;
      }
    }
  }

  const customers: ShopCustomerRecordDto[] = Array.from(grouped.entries()).map(
    ([customerId, agg]) => {
      const profile = profileMap.get(customerId);
      const rawName = profile?.full_name ?? "Customer";
      return {
        customerId,
        displayName: canViewPii ? rawName : maskReviewerName(rawName),
        email: canViewPii ? (profile?.email ?? null) : null,
        phone: canViewPii ? (profile?.phone ?? null) : null,
        city: profile?.default_city ?? null,
        totalEnquiries: agg.total,
        completedEnquiries: agg.completed,
        activeEnquiries: agg.active,
        latestEnquiryId: agg.latest.id,
        latestEnquiryNo: agg.latest.enquiry_no,
        latestBuildName: agg.latest.build_name,
        latestStatus: agg.latest.status,
        lastEnquiryAt: agg.latest.updated_at,
        openFollowUpsCount: agg.openFollowUps,
      };
    },
  );

  customers.sort((a, b) => b.lastEnquiryAt.localeCompare(a.lastEnquiryAt));

  return {
    shopId: scoped.shopId,
    canViewPii,
    totalCustomers: customers.length,
    customers,
  };
}
