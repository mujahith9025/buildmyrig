import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { uuidSchema } from "@/lib/validation/common";
import { flagShopReview } from "@/services/review.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_REVIEW_FLAG");
  const reviewId = uuidSchema.parse(params.id);
  const rateKey = getClientRateLimitKey(request, "shop-review-flag", context.shopId);
  enforceRateLimit(rateKey, 15, 60_000);

  const rawBody: unknown = await request.json();
  const flagged = await flagShopReview(context, reviewId, rawBody);
  return ok(flagged, 201, requestId);
});
