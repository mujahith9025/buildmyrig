import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { listCustomerOwnReviews, submitCustomerReview } from "@/services/review.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireRole(["CUSTOMER"]);
  const items = await listCustomerOwnReviews(context);
  return ok(items, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const rateKey = getClientRateLimitKey(request, "customer-review-submit", context.userId);
  enforceRateLimit(rateKey, 10, 60_000);

  const rawBody: unknown = await request.json();
  const created = await submitCustomerReview(context, rawBody);
  return ok(created, 201, requestId);
});
