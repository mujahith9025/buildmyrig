import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { createFollowUpSchema, followUpFilterSchema } from "@/lib/validation/follow-up";
import { assertNoClientCrossShopSpoofFields } from "@/lib/validation/shop-enquiry";
import { createShopFollowUp, listShopFollowUps } from "@/services/shop-followup.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_ENQUIRY_VIEW");
  const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filter = followUpFilterSchema.parse(rawParams);
  const dashboard = await listShopFollowUps(context, filter);
  return ok(dashboard, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_ENQUIRY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop-follow-up-create", context.userId),
    60,
    60_000,
  );

  const rawBody: unknown = await request.json();
  assertNoClientCrossShopSpoofFields(rawBody);

  const input = createFollowUpSchema.parse(rawBody);
  const followUp = await createShopFollowUp(context, input);
  return ok({ followUp }, 201, requestId);
});
