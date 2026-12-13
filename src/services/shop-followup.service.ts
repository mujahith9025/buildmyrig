import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import {
  FOLLOW_UP_TYPE_LABELS,
  computeEffectiveFollowUpStatus,
  type CreateFollowUpInput,
  type FollowUpActionInput,
  type FollowUpDisplayStatus,
  type FollowUpFilterInput,
  type FollowUpPriority,
  type FollowUpStoredStatus,
  type FollowUpType,
} from "@/lib/validation/follow-up";
import { CUSTOMER_HIDDEN_ACTIVITY_TYPES } from "@/services/enquiry.service";
import { dispatchNotification } from "@/services/notification.service";
import type {
  Database,
  EnquiryFollowUpRow,
  EnquiryRow,
  EnquiryStatus,
  ShopMemberRole,
} from "@/types/database.types";

export interface ShopFollowUpServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
  now?: Date;
}

export interface ShopFollowUpItemDto {
  id: string;
  enquiryId: string;
  enquiryNo: string;
  buildName: string;
  enquiryStatus: EnquiryStatus;
  customerName: string;
  followUpType: FollowUpType;
  followUpTypeLabel: string;
  scheduledFor: string;
  priority: FollowUpPriority;
  storedStatus: FollowUpStoredStatus;
  effectiveStatus: FollowUpDisplayStatus;
  assignedToUserId: string | null;
  assignedToName: string | null;
  createdByUserId: string;
  note: string | null;
  outcomeNote: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShopFollowUpDashboardDto {
  shopId: string;
  counts: {
    total: number;
    dueToday: number;
    overdue: number;
    upcoming: number;
    completed: number;
    cancelled: number;
    assignedToMe: number;
  };
  teamMembers: Array<{
    userId: string;
    fullName: string;
    role: ShopMemberRole;
  }>;
  items: ShopFollowUpItemDto[];
}

export interface GeneratedReminderSummaryDto {
  generatedCount: number;
  overdueCount: number;
  dueTodayCount: number;
  quotationApproachingCount: number;
  inactiveEnquiryCount: number;
  pendingDecisionCount: number;
}

export function classifyActivityVisibility(
  activityType: string,
  storedVisibility?: "CUSTOMER_VISIBLE" | "INTERNAL" | null,
): "CUSTOMER_VISIBLE" | "INTERNAL" {
  if (storedVisibility === "INTERNAL" || CUSTOMER_HIDDEN_ACTIVITY_TYPES.has(activityType)) {
    return "INTERNAL";
  }
  return "CUSTOMER_VISIBLE";
}

async function resolveDb(deps?: ShopFollowUpServiceDeps): Promise<SupabaseClient<Database> | null> {
  if (deps?.supabase !== undefined) return deps.supabase;
  return getSupabaseServerClient();
}

async function syncEnquiryNextFollowUp(
  supabase: SupabaseClient<Database>,
  enquiryId: string,
  shopId: string,
  nowIso: string,
) {
  const { data: pending } = await supabase
    .from("enquiry_follow_ups")
    .select("scheduled_for")
    .eq("enquiry_id", enquiryId)
    .eq("shop_id", shopId)
    .eq("status", "PENDING")
    .order("scheduled_for", { ascending: true });

  const nextScheduled = (pending ?? [])[0]?.scheduled_for ?? null;
  await supabase
    .from("enquiries")
    .update({
      next_follow_up_at: nextScheduled,
      last_shop_activity_at: nowIso,
    })
    .eq("id", enquiryId)
    .eq("shop_id", shopId);
}

async function fetchShopTeamMembers(
  supabase: SupabaseClient<Database>,
  shopId: string,
): Promise<Array<{ userId: string; fullName: string; role: ShopMemberRole }>> {
  const [membersRes, shopRes] = await Promise.all([
    supabase
      .from("shop_members")
      .select("user_id, member_role, is_active")
      .eq("shop_id", shopId)
      .eq("is_active", true),
    supabase.from("shops").select("owner_user_id").eq("id", shopId).maybeSingle(),
  ]);

  const roleMap = new Map<string, ShopMemberRole>();
  if (shopRes.data?.owner_user_id) {
    roleMap.set(shopRes.data.owner_user_id, "OWNER");
  }
  for (const m of (membersRes.data ?? []) as Array<{
    user_id: string;
    member_role: ShopMemberRole;
  }>) {
    roleMap.set(m.user_id, m.member_role);
  }

  const userIds = Array.from(roleMap.keys());
  if (userIds.length === 0) return [];

  const nameMap = new Map<string, string>();
  try {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", userIds);
    for (const p of (profiles ?? []) as Array<{ id: string; full_name: string | null }>) {
      if (p.full_name) nameMap.set(p.id, p.full_name);
    }
  } catch {
    // Optional in lightweight test doubles
  }

  return userIds.map((uid) => ({
    userId: uid,
    fullName: nameMap.get(uid) ?? `Shop ${roleMap.get(uid)?.toLowerCase() ?? "member"}`,
    role: roleMap.get(uid)!,
  }));
}

export async function listShopFollowUps(
  context: AuthenticatedContext,
  filter?: Partial<FollowUpFilterInput>,
  deps?: ShopFollowUpServiceDeps,
): Promise<ShopFollowUpDashboardDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_VIEW");
  const now = deps?.now ?? new Date();

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      shopId: scoped.shopId,
      counts: {
        total: 0,
        dueToday: 0,
        overdue: 0,
        upcoming: 0,
        completed: 0,
        cancelled: 0,
        assignedToMe: 0,
      },
      teamMembers: [],
      items: [],
    };
  }

  const supabase = await resolveDb(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const [{ data: followUpRows }, { data: enquiryRows }, teamMembers] = await Promise.all([
    supabase
      .from("enquiry_follow_ups")
      .select("*")
      .eq("shop_id", scoped.shopId)
      .order("scheduled_for", { ascending: true }),
    supabase
      .from("enquiries")
      .select("id, enquiry_no, build_name, status, customer_contact_snapshot")
      .eq("shop_id", scoped.shopId)
      .is("deleted_at", null),
    fetchShopTeamMembers(supabase, scoped.shopId),
  ]);

  const enquiryMap = new Map<
    string,
    Pick<EnquiryRow, "id" | "enquiry_no" | "build_name" | "status" | "customer_contact_snapshot">
  >();
  for (const e of (enquiryRows ?? []) as Array<
    Pick<EnquiryRow, "id" | "enquiry_no" | "build_name" | "status" | "customer_contact_snapshot">
  >) {
    enquiryMap.set(e.id, e);
  }

  const memberNameMap = new Map(teamMembers.map((m) => [m.userId, m.fullName]));

  const enrichedAll: ShopFollowUpItemDto[] = ((followUpRows ?? []) as EnquiryFollowUpRow[]).map(
    (f) => {
      const enq = enquiryMap.get(f.enquiry_id);
      const effectiveStatus = computeEffectiveFollowUpStatus(f.status, f.scheduled_for, now);
      return {
        id: f.id,
        enquiryId: f.enquiry_id,
        enquiryNo: enq?.enquiry_no ?? "Enquiry",
        buildName: enq?.build_name ?? "PC Configuration",
        enquiryStatus: enq?.status ?? "NEW",
        customerName: enq?.customer_contact_snapshot?.fullName ?? "Customer",
        followUpType: f.follow_up_type,
        followUpTypeLabel: FOLLOW_UP_TYPE_LABELS[f.follow_up_type] ?? f.follow_up_type,
        scheduledFor: f.scheduled_for,
        priority: f.priority,
        storedStatus: f.status,
        effectiveStatus,
        assignedToUserId: f.assigned_to_user_id,
        assignedToName: f.assigned_to_user_id
          ? (memberNameMap.get(f.assigned_to_user_id) ?? "Assigned member")
          : null,
        createdByUserId: f.created_by_user_id,
        note: f.note,
        outcomeNote: f.outcome_note,
        completedAt: f.completed_at,
        cancelledAt: f.cancelled_at,
        cancellationReason: f.cancellation_reason,
        createdAt: f.created_at,
        updatedAt: f.updated_at,
      };
    },
  );

  const counts = {
    total: enrichedAll.length,
    dueToday: enrichedAll.filter((i) => i.effectiveStatus === "DUE_TODAY").length,
    overdue: enrichedAll.filter((i) => i.effectiveStatus === "OVERDUE").length,
    upcoming: enrichedAll.filter((i) => i.effectiveStatus === "PENDING").length,
    completed: enrichedAll.filter((i) => i.effectiveStatus === "COMPLETED").length,
    cancelled: enrichedAll.filter((i) => i.effectiveStatus === "CANCELLED").length,
    assignedToMe: enrichedAll.filter(
      (i) => i.assignedToUserId === context.userId && i.storedStatus === "PENDING",
    ).length,
  };

  const statusFilter = filter?.status ?? "ALL";
  const priorityFilter = filter?.priority ?? "ALL";
  const assignedFilter = filter?.assignedTo ?? "ALL";
  const dateFilter = filter?.date;
  const qLower = filter?.q?.trim().toLowerCase() ?? "";

  const filtered = enrichedAll.filter((item) => {
    if (statusFilter === "TODAY_AND_OVERDUE") {
      if (item.effectiveStatus !== "DUE_TODAY" && item.effectiveStatus !== "OVERDUE") return false;
    } else if (statusFilter !== "ALL" && item.effectiveStatus !== statusFilter) {
      return false;
    }

    if (priorityFilter !== "ALL" && item.priority !== priorityFilter) {
      return false;
    }

    if (assignedFilter === "ME") {
      if (item.assignedToUserId !== context.userId) return false;
    } else if (assignedFilter !== "ALL" && item.assignedToUserId !== assignedFilter) {
      return false;
    }

    if (dateFilter && item.scheduledFor.slice(0, 10) !== dateFilter) {
      return false;
    }

    if (qLower) {
      const hay =
        `${item.enquiryNo} ${item.customerName} ${item.buildName} ${item.note ?? ""}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }

    return true;
  });

  return {
    shopId: scoped.shopId,
    counts,
    teamMembers,
    items: filtered,
  };
}

export async function createShopFollowUp(
  context: AuthenticatedContext,
  input: CreateFollowUpInput,
  deps?: ShopFollowUpServiceDeps,
): Promise<ShopFollowUpItemDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_MANAGE");
  const supabase = await resolveDb(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: enquiry } = await supabase
    .from("enquiries")
    .select("id, enquiry_no, build_name, status, customer_contact_snapshot")
    .eq("id", input.enquiryId)
    .eq("shop_id", scoped.shopId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!enquiry) {
    throw new AppError("NOT_FOUND", "Enquiry not found for your authorized shop.", 404);
  }

  const assigneeId = input.assignedToUserId ?? context.userId;
  const teamMembers = await fetchShopTeamMembers(supabase, scoped.shopId);
  if (assigneeId && teamMembers.length > 0 && !teamMembers.some((m) => m.userId === assigneeId)) {
    throw new AppError(
      "FORBIDDEN",
      "Follow-ups can only be assigned to active members of your own shop.",
      403,
    );
  }

  const nowIso = (deps?.now ?? new Date()).toISOString();
  const { data: inserted, error } = await supabase
    .from("enquiry_follow_ups")
    .insert({
      enquiry_id: enquiry.id,
      shop_id: scoped.shopId,
      assigned_to_user_id: assigneeId,
      created_by_user_id: context.userId,
      follow_up_type: input.followUpType,
      scheduled_for: input.scheduledFor,
      priority: input.priority,
      status: "PENDING",
      note: input.note ?? null,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    throw new AppError("INTERNAL_ERROR", "Unable to schedule follow-up.", 500);
  }

  await Promise.all([
    syncEnquiryNextFollowUp(supabase, enquiry.id, scoped.shopId, nowIso),
    supabase.from("enquiry_activities").insert({
      enquiry_id: enquiry.id,
      activity_type: "SHOP_FOLLOW_UP_CREATED",
      actor_user_id: context.userId,
      actor_role: "SHOP_OWNER",
      visibility_level: "INTERNAL",
      description: `Scheduled ${FOLLOW_UP_TYPE_LABELS[input.followUpType]} follow-up for ${new Date(input.scheduledFor).toLocaleString()} (${input.priority}).`,
      metadata: {
        followUpId: inserted.id,
        followUpType: input.followUpType,
        priority: input.priority,
        assignedToUserId: assigneeId,
      },
    }),
  ]);

  try {
    await supabase.from("audit_logs").insert({
      actor_user_id: context.userId,
      actor_role: "SHOP_OWNER",
      action: "SHOP_FOLLOW_UP_CREATED",
      entity_type: "enquiry_follow_ups",
      entity_id: inserted.id,
      after_state: {
        shopId: scoped.shopId,
        enquiryId: enquiry.id,
        followUpType: input.followUpType,
        scheduledFor: input.scheduledFor,
        priority: input.priority,
      },
    });
  } catch {
    // Optional in lightweight test doubles
  }

  const row = inserted as EnquiryFollowUpRow;
  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    enquiryNo: enquiry.enquiry_no,
    buildName: enquiry.build_name,
    enquiryStatus: enquiry.status,
    customerName: enquiry.customer_contact_snapshot?.fullName ?? "Customer",
    followUpType: row.follow_up_type,
    followUpTypeLabel: FOLLOW_UP_TYPE_LABELS[row.follow_up_type],
    scheduledFor: row.scheduled_for,
    priority: row.priority,
    storedStatus: row.status,
    effectiveStatus: computeEffectiveFollowUpStatus(row.status, row.scheduled_for, deps?.now),
    assignedToUserId: row.assigned_to_user_id,
    assignedToName: teamMembers.find((m) => m.userId === row.assigned_to_user_id)?.fullName ?? null,
    createdByUserId: row.created_by_user_id,
    note: row.note,
    outcomeNote: row.outcome_note,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    cancellationReason: row.cancellation_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function performFollowUpAction(
  context: AuthenticatedContext,
  followUpId: string,
  input: FollowUpActionInput,
  deps?: ShopFollowUpServiceDeps,
): Promise<ShopFollowUpItemDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_MANAGE");
  if (!uuidSchema.safeParse(followUpId).success) {
    throw new AppError("VALIDATION_ERROR", "Invalid follow-up ID format.", 400);
  }

  const supabase = await resolveDb(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: existing } = await supabase
    .from("enquiry_follow_ups")
    .select("*")
    .eq("id", followUpId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Follow-up record not found for your authorized shop.", 404);
  }

  const cur = existing as EnquiryFollowUpRow;
  const now = deps?.now ?? new Date();
  const nowIso = now.toISOString();

  const updatePayload: Database["public"]["Tables"]["enquiry_follow_ups"]["Update"] = {
    updated_at: nowIso,
  };
  let activityType = "SHOP_FOLLOW_UP_UPDATED";
  let activityDesc = "Updated shop follow-up.";

  if (input.action === "COMPLETE") {
    if (cur.status === "CANCELLED") {
      throw new AppError(
        "VALIDATION_ERROR",
        "Cannot complete a cancelled follow-up. Reschedule it first.",
        400,
      );
    }
    updatePayload.status = "COMPLETED";
    updatePayload.completed_at = nowIso;
    updatePayload.completed_by_user_id = context.userId;
    updatePayload.outcome_note = input.outcomeNote?.trim() || cur.outcome_note || null;
    activityType = "SHOP_FOLLOW_UP_COMPLETED";
    activityDesc = input.outcomeNote?.trim()
      ? `Completed ${FOLLOW_UP_TYPE_LABELS[cur.follow_up_type]} follow-up: ${input.outcomeNote.trim()}`
      : `Completed ${FOLLOW_UP_TYPE_LABELS[cur.follow_up_type]} follow-up.`;
  } else if (input.action === "RESCHEDULE") {
    if (!input.scheduledFor) {
      throw new AppError("VALIDATION_ERROR", "New scheduled date & time is required.", 400);
    }
    updatePayload.status = "PENDING";
    updatePayload.scheduled_for = input.scheduledFor;
    updatePayload.completed_at = null;
    updatePayload.completed_by_user_id = null;
    updatePayload.cancelled_at = null;
    updatePayload.cancellation_reason = null;
    if (input.note !== undefined) updatePayload.note = input.note;
    if (input.priority !== undefined) updatePayload.priority = input.priority;
    if (input.assignedToUserId !== undefined) {
      updatePayload.assigned_to_user_id = input.assignedToUserId;
    }
    activityType = "SHOP_FOLLOW_UP_RESCHEDULED";
    activityDesc = `Rescheduled ${FOLLOW_UP_TYPE_LABELS[cur.follow_up_type]} follow-up to ${new Date(input.scheduledFor).toLocaleString()}.`;
  } else if (input.action === "CANCEL") {
    const cleanReason = input.reason?.trim() ?? "";
    if (cleanReason.length < 3) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Cancellation reason must be at least 3 characters.",
        400,
      );
    }
    updatePayload.status = "CANCELLED";
    updatePayload.cancelled_at = nowIso;
    updatePayload.cancellation_reason = cleanReason;
    activityType = "SHOP_FOLLOW_UP_CANCELLED";
    activityDesc = `Cancelled ${FOLLOW_UP_TYPE_LABELS[cur.follow_up_type]} follow-up (${cleanReason}).`;
  } else if (input.action === "UPDATE_NOTE") {
    if (input.note !== undefined) updatePayload.note = input.note;
    if (input.priority !== undefined) updatePayload.priority = input.priority;
    if (input.assignedToUserId !== undefined) {
      const teamMembers = await fetchShopTeamMembers(supabase, scoped.shopId);
      if (
        input.assignedToUserId &&
        teamMembers.length > 0 &&
        !teamMembers.some((m) => m.userId === input.assignedToUserId)
      ) {
        throw new AppError("FORBIDDEN", "Cannot assign follow-up outside your shop.", 403);
      }
      updatePayload.assigned_to_user_id = input.assignedToUserId;
    }
    activityDesc = `Updated follow-up notes/priority for ${FOLLOW_UP_TYPE_LABELS[cur.follow_up_type]}.`;
  }

  await supabase
    .from("enquiry_follow_ups")
    .update(updatePayload)
    .eq("id", followUpId)
    .eq("shop_id", scoped.shopId);

  await Promise.all([
    syncEnquiryNextFollowUp(supabase, cur.enquiry_id, scoped.shopId, nowIso),
    supabase.from("enquiry_activities").insert({
      enquiry_id: cur.enquiry_id,
      activity_type: activityType,
      actor_user_id: context.userId,
      actor_role: "SHOP_OWNER",
      visibility_level: "INTERNAL",
      description: activityDesc,
      metadata: { followUpId, action: input.action },
    }),
  ]);

  try {
    await supabase.from("audit_logs").insert({
      actor_user_id: context.userId,
      actor_role: "SHOP_OWNER",
      action: activityType,
      entity_type: "enquiry_follow_ups",
      entity_id: followUpId,
      after_state: {
        shopId: scoped.shopId,
        enquiryId: cur.enquiry_id,
        action: input.action,
        status: updatePayload.status ?? cur.status,
      },
    });
  } catch {
    // Optional in test doubles
  }

  const dashboard = await listShopFollowUps(context, {}, { supabase, now });
  const updated = dashboard.items.find((i) => i.id === followUpId);
  if (!updated) {
    throw new AppError("NOT_FOUND", "Follow-up not found after update.", 404);
  }
  return updated;
}

/**
 * Generates deduplicated internal reminders for authorized shop staff/owners without
 * automatically contacting customers or sending external WhatsApp messages.
 */
export async function generateShopInternalReminders(
  context: AuthenticatedContext,
  deps?: ShopFollowUpServiceDeps,
): Promise<GeneratedReminderSummaryDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_VIEW");
  const supabase = await resolveDb(deps);
  if (!supabase) {
    return {
      generatedCount: 0,
      overdueCount: 0,
      dueTodayCount: 0,
      quotationApproachingCount: 0,
      inactiveEnquiryCount: 0,
      pendingDecisionCount: 0,
    };
  }

  const now = deps?.now ?? new Date();
  const dateBucket = now.toISOString().slice(0, 10);
  const notifClient =
    deps?.adminClient !== undefined
      ? deps.adminClient
      : ((isSupabaseConfigured() ? getSupabaseAdminClient() : null) ?? supabase);

  const [followUpsDash, { data: enquiries }] = await Promise.all([
    listShopFollowUps(context, {}, { supabase, now }),
    supabase
      .from("enquiries")
      .select(
        "id, enquiry_no, build_name, status, last_shop_activity_at, quotation_shared_at, created_at",
      )
      .eq("shop_id", scoped.shopId)
      .is("deleted_at", null),
  ]);

  let generatedCount = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let quotationApproachingCount = 0;
  let inactiveEnquiryCount = 0;
  let pendingDecisionCount = 0;

  async function emitReminder(params: {
    recipientUserId: string;
    eventType: string;
    title: string;
    body: string;
    enquiryId: string;
    dedupeKey: string;
  }) {
    if (!notifClient) return;
    const res = await dispatchNotification(notifClient, {
      userId: params.recipientUserId,
      targetRole: "SHOP_OWNER",
      eventType: params.eventType,
      title: params.title,
      body: params.body,
      entityType: "enquiries",
      entityId: params.enquiryId,
      dedupeKey: params.dedupeKey,
      destinationUrl: `/shop/enquiries/${params.enquiryId}`,
    });
    if (res.created) generatedCount += 1;
  }

  for (const fu of followUpsDash.items) {
    if (fu.storedStatus !== "PENDING") continue;
    const recipient = fu.assignedToUserId ?? context.userId;

    if (fu.effectiveStatus === "OVERDUE") {
      overdueCount += 1;
      await emitReminder({
        recipientUserId: recipient,
        eventType: "SHOP_FOLLOWUP_OVERDUE",
        title: `Overdue Follow-Up: ${fu.enquiryNo}`,
        body: `${fu.followUpTypeLabel} for ${fu.customerName} (${fu.buildName}) was scheduled for ${new Date(fu.scheduledFor).toLocaleString()}.`,
        enquiryId: fu.enquiryId,
        dedupeKey: `shop-rem:${scoped.shopId}:overdue:${fu.id}:${dateBucket}`,
      });
    } else if (fu.effectiveStatus === "DUE_TODAY") {
      dueTodayCount += 1;
      await emitReminder({
        recipientUserId: recipient,
        eventType: "SHOP_FOLLOWUP_DUE_TODAY",
        title: `Follow-Up Due Today: ${fu.enquiryNo}`,
        body: `${fu.followUpTypeLabel} with ${fu.customerName} is due today at ${new Date(fu.scheduledFor).toLocaleTimeString()}.`,
        enquiryId: fu.enquiryId,
        dedupeKey: `shop-rem:${scoped.shopId}:today:${fu.id}:${dateBucket}`,
      });
    } else if (
      fu.followUpType === "FOLLOW_UP_ON_QUOTATION" &&
      Date.parse(fu.scheduledFor) - now.getTime() <= 24 * 60 * 60 * 1000
    ) {
      quotationApproachingCount += 1;
      await emitReminder({
        recipientUserId: recipient,
        eventType: "SHOP_QUOTATION_FOLLOWUP_APPROACHING",
        title: `Quotation Follow-Up Approaching: ${fu.enquiryNo}`,
        body: `Scheduled quotation follow-up for ${fu.customerName} arrives within 24 hours.`,
        enquiryId: fu.enquiryId,
        dedupeKey: `shop-rem:${scoped.shopId}:quote:${fu.id}:${dateBucket}`,
      });
    }
  }

  const nowMs = now.getTime();
  const inactiveThresholdMs = 72 * 60 * 60 * 1000;
  const pendingDecisionThresholdMs = 5 * 24 * 60 * 60 * 1000;

  for (const enq of (enquiries ?? []) as Array<
    Pick<
      EnquiryRow,
      | "id"
      | "enquiry_no"
      | "build_name"
      | "status"
      | "last_shop_activity_at"
      | "quotation_shared_at"
      | "created_at"
    >
  >) {
    if (enq.status === "COMPLETED" || enq.status === "CANCELLED") continue;
    const lastActivityMs = Date.parse(enq.last_shop_activity_at ?? enq.created_at);
    if (
      enq.status !== "QUOTATION_SHARED" &&
      enq.status !== "CONFIRMED" &&
      Number.isFinite(lastActivityMs) &&
      nowMs - lastActivityMs > inactiveThresholdMs
    ) {
      inactiveEnquiryCount += 1;
      await emitReminder({
        recipientUserId: context.userId,
        eventType: "SHOP_ENQUIRY_INACTIVE",
        title: `Inactive Enquiry Needs Attention: ${enq.enquiry_no}`,
        body: `Enquiry "${enq.build_name}" has had no recorded shop activity in over 72 hours.`,
        enquiryId: enq.id,
        dedupeKey: `shop-rem:${scoped.shopId}:inactive:${enq.id}:${dateBucket}`,
      });
    }

    if (enq.status === "QUOTATION_SHARED") {
      const quoteMs = Date.parse(enq.quotation_shared_at ?? enq.created_at);
      if (Number.isFinite(quoteMs) && nowMs - quoteMs > pendingDecisionThresholdMs) {
        pendingDecisionCount += 1;
        await emitReminder({
          recipientUserId: context.userId,
          eventType: "SHOP_PENDING_CUSTOMER_DECISION",
          title: `Pending Customer Decision: ${enq.enquiry_no}`,
          body: `Quotation status for "${enq.build_name}" has been open for over 5 days.`,
          enquiryId: enq.id,
          dedupeKey: `shop-rem:${scoped.shopId}:decision:${enq.id}:${dateBucket}`,
        });
      }
    }
  }

  return {
    generatedCount,
    overdueCount,
    dueTodayCount,
    quotationApproachingCount,
    inactiveEnquiryCount,
    pendingDecisionCount,
  };
}
