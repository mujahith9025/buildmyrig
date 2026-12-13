import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { resetAuthenticatedPassword } from "@/services/auth.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  enforceRateLimit(getClientRateLimitKey(request, "auth-reset-password"), 10, 60_000);

  const rawBody: unknown = await request.json();
  const input = resetPasswordSchema.parse(rawBody);

  await resetAuthenticatedPassword(input.password);
  return ok({ passwordUpdated: true }, 200, requestId);
});
