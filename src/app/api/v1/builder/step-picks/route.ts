import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { sanitizeWizardPayload, stepPicksRequestSchema } from "@/lib/validation/builder-wizard";
import { getWizardStepPicks } from "@/services/builder-wizard.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "builder-step-picks"),
    90,
    60_000,
    { failPolicy: "bounded-strict" },
  );

  const rawBody: unknown = sanitizeWizardPayload(await request.json());
  const input = stepPicksRequestSchema.parse(rawBody);
  const result = await getWizardStepPicks(input);
  return ok(result, 200, requestId);
});
