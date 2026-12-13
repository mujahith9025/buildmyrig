import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  recommendationDecisionSchema,
  sanitizeAndAssertComparisonInput,
} from "@/lib/validation/comparison";
import { recordCustomerRecommendationDecision } from "@/services/comparison.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);

  const rawBody: unknown = sanitizeAndAssertComparisonInput(await request.json());
  const input = recommendationDecisionSchema.parse(rawBody);
  const recorded = await recordCustomerRecommendationDecision(context, input);
  return ok(recorded, 200, requestId);
});
