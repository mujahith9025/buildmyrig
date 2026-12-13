import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  alternativesRequestSchema,
  sanitizeAndAssertComparisonInput,
} from "@/lib/validation/comparison";
import { getAlternativeComponentsForSlot } from "@/services/comparison.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  enforceRateLimit(getClientRateLimitKey(request, "component_alternatives"), 40, 60_000);

  const rawBody: unknown = sanitizeAndAssertComparisonInput(await request.json());
  const input = alternativesRequestSchema.parse(rawBody);
  const result = await getAlternativeComponentsForSlot(input);
  return ok(result, 200, requestId);
});
