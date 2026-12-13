import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { changePasswordSchema } from "@/lib/validation/auth";
import { changeUserPassword } from "@/services/auth.service";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await getAuthenticatedContext();

  enforceRateLimit(
    getClientRateLimitKey(request, "change-password", context.userId),
    5,
    FIFTEEN_MINUTES_MS,
  );

  const rawBody: unknown = await request.json();
  const input = changePasswordSchema.parse(rawBody);

  await changeUserPassword(context.email, input.currentPassword, input.newPassword);
  return ok({ passwordUpdated: true }, 200, requestId);
});
