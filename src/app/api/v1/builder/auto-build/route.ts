import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { autoBuildRequestSchema, sanitizeWizardPayload } from "@/lib/validation/builder-wizard";
import { generateSmartAutoBuild } from "@/services/builder-wizard.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "builder-auto-build"),
    30,
    60_000,
    { failPolicy: "bounded-strict" },
  );

  const rawBody: unknown = sanitizeWizardPayload(await request.json());
  const input = autoBuildRequestSchema.parse(rawBody);
  const result = await generateSmartAutoBuild(input);
  return ok(result, 200, requestId);
});
