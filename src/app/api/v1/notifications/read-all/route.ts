import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { markAllCustomerNotificationsRead } from "@/services/notification.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  enforceRateLimit(
    getClientRateLimitKey(request, "customer-notif-read-all", context.userId),
    30,
    60_000,
  );

  const result = await markAllCustomerNotificationsRead(context);
  return ok(result, 200, requestId);
});
