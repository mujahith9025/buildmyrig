import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { followUpActionSchema } from "@/lib/validation/follow-up";
import { assertNoClientCrossShopSpoofFields } from "@/lib/validation/shop-enquiry";
import { performFollowUpAction } from "@/services/shop-followup.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_ENQUIRY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop-follow-up-action", context.userId),
    60,
    60_000,
  );

  const rawBody: unknown = await request.json();
  assertNoClientCrossShopSpoofFields(rawBody);

  const input = followUpActionSchema.parse(rawBody);
  const followUp = await performFollowUpAction(context, params.id, input);
  return ok({ followUp }, 200, requestId);
});
