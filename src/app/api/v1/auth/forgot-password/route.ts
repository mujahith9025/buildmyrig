import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { requestPasswordRecovery } from "@/services/auth.service";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);

  const rawBody: unknown = await request.json();
  const input = forgotPasswordSchema.parse(rawBody);

  enforceRateLimit(
    getClientRateLimitKey(request, "forgot-password", input.email),
    5,
    FIFTEEN_MINUTES_MS,
  );

  const result = await requestPasswordRecovery(input.email);
  return ok(result, 200, requestId);
});
