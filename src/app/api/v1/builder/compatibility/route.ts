import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  assertNoClientBuildSpoofFields,
  compatibilityCheckRequestSchema,
} from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { runServerCompatibilityCheck } from "@/services/builder.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  enforceRateLimit(getClientRateLimitKey(request, "builder-compat"), 60, 60_000);
  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const input = compatibilityCheckRequestSchema.parse(rawBody);
  const result = await runServerCompatibilityCheck(input);
  return ok(result, 200, requestId);
});
