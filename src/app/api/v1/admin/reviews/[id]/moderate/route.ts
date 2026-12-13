import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { uuidSchema } from "@/lib/validation/common";
import { moderateReviewAsAdmin } from "@/services/review.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const reviewId = uuidSchema.parse(params.id);
  const rateKey = getClientRateLimitKey(request, "admin-review-moderate", actor.userId);
  enforceRateLimit(rateKey, 60, 60_000);

  const rawBody: unknown = await request.json();
  const moderated = await moderateReviewAsAdmin(actor, reviewId, rawBody);
  return ok(moderated, 200, requestId);
});
