import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { componentApprovalActionSchema } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import { reviewComponentStatus } from "@/services/catalogue.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const componentId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const input = componentApprovalActionSchema.parse(rawBody);
  const updated = await reviewComponentStatus(actor, componentId, input);
  return ok(updated, 200, requestId);
});
