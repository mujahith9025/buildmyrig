import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  assertNoClientCrossShopSpoofFields,
  shopEnquiryActionSchema,
} from "@/lib/validation/shop-enquiry";
import { getShopEnquiryDetail, performShopEnquiryAction } from "@/services/shop-enquiry.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  const context = await requireShopPermission("SHOP_ENQUIRY_VIEW");
  const detail = await getShopEnquiryDetail(context, params.id);
  return ok(detail, 200, requestId);
});

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_ENQUIRY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop-enquiry-action", context.userId),
    60,
    60_000,
  );

  const rawBody: unknown = await request.json();
  assertNoClientCrossShopSpoofFields(rawBody);

  const input = shopEnquiryActionSchema.parse(rawBody);
  const updated = await performShopEnquiryAction(context, params.id, input);
  return ok(updated, 200, requestId);
});
