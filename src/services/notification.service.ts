import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { isSupabaseConfigured } from "@/lib/env";
import { logEvent } from "@/lib/logger";
import { getNotificationChannelStatus } from "@/lib/notifications/provider";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { AppRole, Database, NotificationRow } from "@/types/database.types";

export interface NotificationServiceDeps {
  supabase?: SupabaseClient<Database> | null;
}

export interface NotificationCreateInput {
  userId?: string | null;
  targetRole?: AppRole | null;
  eventType: string;
  title: string;
  body: string;
  entityType?: string;
  entityId?: string;
  dedupeKey?: string;
  destinationUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationDeliveryResult {
  created: boolean;
  deduplicated?: boolean;
  emailSent: boolean;
  deliveryChannel: "IN_APP";
  deliveryNote: string;
}

export interface CustomerNotificationDto {
  id: string;
  customerId: string;
  enquiryId: string | null;
  entityType: string | null;
  entityId: string | null;
  notificationType: string;
  title: string;
  message: string;
  destinationUrl: string | null;
  deliveryChannel: string;
  readAt: string | null;
  isRead: boolean;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface CustomerNotificationListDto {
  items: CustomerNotificationDto[];
  unreadCount: number;
  totalCount: number;
  channels: ReturnType<typeof getNotificationChannelStatus>;
}

const CUSTOMER_NOTIFICATION_COLUMNS =
  "id, user_id, target_role, event_type, title, body, entity_type, entity_id, destination_url, metadata, delivery_channel, email_sent, delivery_note, read_at, created_at";

function mapNotificationRow(row: NotificationRow, fallbackUserId: string): CustomerNotificationDto {
  const enquiryId = row.entity_type === "enquiries" && row.entity_id ? row.entity_id : null;
  const fallbackDest = enquiryId ? `/my-enquiries/${enquiryId}` : null;
  return {
    id: row.id,
    customerId: row.user_id ?? fallbackUserId,
    enquiryId,
    entityType: row.entity_type,
    entityId: row.entity_id,
    notificationType: row.event_type,
    title: row.title,
    message: row.body,
    destinationUrl: row.destination_url ?? fallbackDest,
    deliveryChannel: row.delivery_channel,
    readAt: row.read_at,
    isRead: Boolean(row.read_at),
    createdAt: row.created_at,
    metadata: (row.metadata as Record<string, unknown> | undefined) ?? {},
  };
}

/**
 * Records an in-app notification truthfully and prevents duplicates when `dedupeKey` is supplied.
 * External email delivery is never claimed unless a verified email integration provider is active.
 */
export async function dispatchNotification(
  adminClient: SupabaseClient<Database>,
  input: NotificationCreateInput,
): Promise<NotificationDeliveryResult> {
  const channelStatus = getNotificationChannelStatus();
  const deliveryNote = channelStatus.email.configured
    ? `In-app notification stored; external email provider (${channelStatus.email.provider}) configured.`
    : "Email delivery provider not configured; stored as in-app notification only.";

  // Deterministic pre-check prevents duplicates both in live PostgreSQL and lightweight unit test mocks
  if (input.dedupeKey && input.userId) {
    try {
      const { data: existing } = await adminClient
        .from("notifications")
        .select("id")
        .eq("user_id", input.userId)
        .eq("dedupe_key", input.dedupeKey)
        .maybeSingle();

      if (existing) {
        return {
          created: false,
          deduplicated: true,
          emailSent: false,
          deliveryChannel: "IN_APP",
          deliveryNote: "Duplicate notification suppressed via dedupeKey.",
        };
      }
    } catch {
      // Fall through to insert if mock DB does not index dedupe_key
    }
  }

  const insertPayload: Database["public"]["Tables"]["notifications"]["Insert"] = {
    user_id: input.userId ?? null,
    target_role: input.targetRole ?? null,
    event_type: input.eventType,
    title: input.title,
    body: input.body,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    delivery_channel: "IN_APP",
    email_sent: false,
    delivery_note: deliveryNote,
    ...(input.dedupeKey ? { dedupe_key: input.dedupeKey } : {}),
    ...(input.destinationUrl ? { destination_url: input.destinationUrl } : {}),
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };

  const { error } = await adminClient.from("notifications").insert(insertPayload);

  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "23505" || error.message?.includes("duplicate key")) {
      return {
        created: false,
        deduplicated: true,
        emailSent: false,
        deliveryChannel: "IN_APP",
        deliveryNote: "Duplicate notification prevented cleanly by unique constraint.",
      };
    }

    logEvent("warn", "Failed to store notification record", {
      eventType: input.eventType,
      errorMessage: error.message,
    });
    return {
      created: false,
      emailSent: false,
      deliveryChannel: "IN_APP",
      deliveryNote: "Notification storage failed or notifications table is unavailable.",
    };
  }

  return {
    created: true,
    deduplicated: false,
    emailSent: false,
    deliveryChannel: "IN_APP",
    deliveryNote,
  };
}

export async function listCustomerNotifications(
  context: AuthenticatedContext,
  options?: { unreadOnly?: boolean; limit?: number },
  deps?: NotificationServiceDeps,
): Promise<CustomerNotificationListDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const channelStatus = getNotificationChannelStatus();

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return { items: [], unreadCount: 0, totalCount: 0, channels: channelStatus };
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);
  const { data } = await supabase
    .from("notifications")
    .select(CUSTOMER_NOTIFICATION_COLUMNS)
    .eq("user_id", context.userId)
    .order("created_at", { ascending: false });

  const allRows = ((data ?? []) as NotificationRow[]).filter(
    (r) => !r.target_role || r.target_role === "CUSTOMER",
  );
  const unreadCount = allRows.filter((r) => !r.read_at).length;
  const filteredRows = options?.unreadOnly ? allRows.filter((r) => !r.read_at) : allRows;

  return assertCustomerPricePrivacy({
    items: filteredRows.slice(0, limit).map((row) => mapNotificationRow(row, context.userId)),
    unreadCount,
    totalCount: allRows.length,
    channels: channelStatus,
  });
}

export async function markCustomerNotificationRead(
  context: AuthenticatedContext,
  notificationId: string,
  deps?: NotificationServiceDeps,
): Promise<CustomerNotificationDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  if (!uuidSchema.safeParse(notificationId).success) {
    throw new AppError("VALIDATION_ERROR", "Invalid notification ID format.", 400);
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: existing } = await supabase
    .from("notifications")
    .select(CUSTOMER_NOTIFICATION_COLUMNS)
    .eq("id", notificationId)
    .eq("user_id", context.userId)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Notification not found in your customer account.", 404);
  }

  const row = existing as NotificationRow;
  if (row.read_at) {
    return assertCustomerPricePrivacy(mapNotificationRow(row, context.userId));
  }

  const now = new Date().toISOString();
  await supabase
    .from("notifications")
    .update({ read_at: now })
    .eq("id", notificationId)
    .eq("user_id", context.userId);

  return assertCustomerPricePrivacy(mapNotificationRow({ ...row, read_at: now }, context.userId));
}

export async function markAllCustomerNotificationsRead(
  context: AuthenticatedContext,
  deps?: NotificationServiceDeps,
): Promise<{ markedCount: number }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: unreadRows } = await supabase
    .from("notifications")
    .select("id")
    .eq("user_id", context.userId)
    .is("read_at", null);

  const ids = (unreadRows ?? []).map((r) => r.id);
  if (ids.length === 0) {
    return { markedCount: 0 };
  }

  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", context.userId)
    .is("read_at", null);

  return { markedCount: ids.length };
}

export async function listRecentAdminNotifications(
  adminClient: SupabaseClient<Database>,
  limit = 10,
): Promise<NotificationRow[]> {
  const { data, error } = await adminClient
    .from("notifications")
    .select("*")
    .eq("target_role", "SUPER_ADMIN")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }
  return data;
}

export async function markNotificationRead(
  adminClient: SupabaseClient<Database>,
  notificationId: string,
): Promise<void> {
  await adminClient
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId);
}
