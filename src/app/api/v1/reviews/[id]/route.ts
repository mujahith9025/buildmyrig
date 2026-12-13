import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { uuidSchema } from "@/lib/validation/common";
import { editCustomerReview, requestModerationReconsideration } from "@/services/review.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const reviewId = uuidSchema.parse(params.id);
  const rateKey = getClientRateLimitKey(request, "customer-review-edit", context.userId);
  enforceRateLimit(rateKey, 15, 60_000);

  const rawBody: unknown = await request.json();
  if (
    rawBody &&
    typeof rawBody === "object" &&
    (rawBody as { action?: unknown }).action === "RECONSIDERATION"
  ) {
    const details = String((rawBody as { details?: unknown }).details ?? "");
    const res = await requestModerationReconsideration(context, reviewId, details);
    return ok(res, 200, requestId);
  }

  const updated = await editCustomerReview(context, reviewId, rawBody);
  return ok(updated, 200, requestId);
});
