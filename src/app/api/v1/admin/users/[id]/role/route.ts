import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { userRoleMutationSchema } from "@/lib/validation/admin";
import { uuidSchema } from "@/lib/validation/common";
import { updateUserRole } from "@/services/admin.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const targetUserId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const input = userRoleMutationSchema.parse(rawBody);
  const updated = await updateUserRole(actor, targetUserId, input);
  return ok(updated, 200, requestId);
});
