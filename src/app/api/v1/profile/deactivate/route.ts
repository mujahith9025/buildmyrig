import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { deactivateAccountSchema } from "@/lib/validation/auth";
import { deactivateUserAccount } from "@/services/profile.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "profile-deactivate", context.userId),
    5,
    60_000,
    { failPolicy: "bounded-strict" },
  );

  const rawBody: unknown = await request.json();
  const input = deactivateAccountSchema.parse(rawBody);

  await deactivateUserAccount(context.userId, context.email, input.confirmEmail);
  return ok({ deactivated: true }, 200, requestId);
});
