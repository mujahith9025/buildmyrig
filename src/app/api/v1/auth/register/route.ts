import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { assertNoPrivilegedKeys, customerRegisterSchema } from "@/lib/validation/auth";
import { registerCustomer } from "@/services/auth.service";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);

  const rawBody: unknown = await request.json();
  assertNoPrivilegedKeys(rawBody);

  const emailCandidate =
    rawBody && typeof rawBody === "object" && "email" in rawBody
      ? String((rawBody as { email?: unknown }).email ?? "")
      : "";

  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "register", emailCandidate),
    5,
    FIFTEEN_MINUTES_MS,
    { failPolicy: "bounded-strict" },
  );

  const input = customerRegisterSchema.parse(rawBody);
  const outcome = await registerCustomer(input);
  return ok(outcome, 201, requestId);
});

export type RegisterPayload = z.infer<typeof customerRegisterSchema>;
