import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  sanitizeAndAssertComparisonInput,
  saveComparisonSchema,
} from "@/lib/validation/comparison";
import {
  listCustomerSavedComparisons,
  saveCustomerComparison,
} from "@/services/comparison.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireRole(["CUSTOMER"]);
  const items = await listCustomerSavedComparisons(context);
  return ok({ items }, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);

  const rawBody: unknown = sanitizeAndAssertComparisonInput(await request.json());
  const input = saveComparisonSchema.parse(rawBody);
  const saved = await saveCustomerComparison(context, input);
  return ok(saved, 201, requestId);
});
