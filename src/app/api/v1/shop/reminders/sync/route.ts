import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { generateShopInternalReminders } from "@/services/shop-followup.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_ENQUIRY_VIEW");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop-reminders-sync", context.userId),
    20,
    60_000,
  );

  const summary = await generateShopInternalReminders(context);
  return ok(summary, 200, requestId);
});
