import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { uuidSchema } from "@/lib/validation/common";
import {
  listRecentAdminNotifications,
  markNotificationRead,
} from "@/services/notification.service";

const markReadSchema = z.object({ notificationId: uuidSchema }).strip();

export const GET = withApiHandler(async (_request, { requestId }) => {
  await requireSuperAdmin();
  const admin = getSupabaseAdminClient();
  const items = await listRecentAdminNotifications(admin, 25);
  return ok(items, 200, requestId);
});

export const PATCH = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  await requireSuperAdmin();
  const admin = getSupabaseAdminClient();
  const rawBody: unknown = await request.json();
  const { notificationId } = markReadSchema.parse(rawBody);
  await markNotificationRead(admin, notificationId);
  return ok({ read: true, id: notificationId }, 200, requestId);
});
