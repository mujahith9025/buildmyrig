import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  compareBuildsRequestSchema,
  sanitizeAndAssertComparisonInput,
} from "@/lib/validation/comparison";
import { compareCustomerSavedBuilds } from "@/services/comparison.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  enforceRateLimit(getClientRateLimitKey(request, "compare_builds", context.userId), 30, 60_000);

  const rawBody: unknown = sanitizeAndAssertComparisonInput(await request.json());
  const input = compareBuildsRequestSchema.parse(rawBody);
  const report = await compareCustomerSavedBuilds(context, input);
  return ok(report, 200, requestId);
});
