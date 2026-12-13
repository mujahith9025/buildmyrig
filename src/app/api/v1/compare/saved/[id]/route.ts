import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { deleteCustomerSavedComparison } from "@/services/comparison.service";

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const comparisonId = uuidSchema.parse(params.id);

  const deleted = await deleteCustomerSavedComparison(context, comparisonId);
  return ok(deleted, 200, requestId);
});
