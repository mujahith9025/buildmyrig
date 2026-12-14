import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/auth";
import { loginWithPassword } from "@/services/auth.service";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const portalLoginSchema = loginSchema
  .extend({
    portalRole: z.enum(["CUSTOMER", "SHOP_OWNER", "SUPER_ADMIN"]).optional(),
  })
  .strip();

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);

  const rawBody: unknown = await request.json();
  const parsed = portalLoginSchema.parse(rawBody);

  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "login", parsed.email),
    10,
    FIFTEEN_MINUTES_MS,
    { failPolicy: "bounded-strict" },
  );

  const outcome = await loginWithPassword(
    {
      email: parsed.email,
      password: parsed.password,
      next: parsed.next,
    },
    parsed.portalRole,
  );

  return ok(outcome, 200, requestId);
});
