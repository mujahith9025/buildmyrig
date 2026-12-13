import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { markCustomerNotificationRead } from "@/services/notification.service";

async function handleMarkRead(request: Request, requestId: string, notificationId: string) {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  enforceRateLimit(
    getClientRateLimitKey(request, "customer-notif-read", context.userId),
    120,
    60_000,
  );

  const notification = await markCustomerNotificationRead(context, notificationId);
  return ok({ notification }, 200, requestId);
}

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) =>
  handleMarkRead(request, requestId, params.id),
);

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) =>
  handleMarkRead(request, requestId, params.id),
);
