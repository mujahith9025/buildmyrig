import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  recommendationsRequestSchema,
  sanitizeAndAssertComparisonInput,
} from "@/lib/validation/comparison";
import { getSmartBuildRecommendations } from "@/services/comparison.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  enforceRateLimit(getClientRateLimitKey(request, "smart_recommendations"), 40, 60_000);

  let authContext = null;
  try {
    authContext = await getAuthenticatedContext();
  } catch {
    authContext = null;
  }

  const rawBody: unknown = sanitizeAndAssertComparisonInput(await request.json());
  const input = recommendationsRequestSchema.parse(rawBody);
  const result = await getSmartBuildRecommendations(input, authContext);
  return ok(result, 200, requestId);
});
