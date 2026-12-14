import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { assertNoPrivilegedKeys, shopApplySchema } from "@/lib/validation/auth";
import { applyForShopOwner } from "@/services/auth.service";

const THIRTY_MINUTES_MS = 30 * 60 * 1000;

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);

  const rawBody: unknown = await request.json();
  assertNoPrivilegedKeys(rawBody);

  const emailCandidate =
    rawBody && typeof rawBody === "object" && "email" in rawBody
      ? String((rawBody as { email?: unknown }).email ?? "")
      : "";

  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "shop-apply", emailCandidate),
    5,
    THIRTY_MINUTES_MS,
    { failPolicy: "bounded-strict" },
  );

  const input = shopApplySchema.parse(rawBody);
  const outcome = await applyForShopOwner(input);
  return ok(outcome, 201, requestId);
});
