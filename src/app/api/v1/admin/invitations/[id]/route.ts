import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { revokeShopInvitation } from "@/services/admin.service";

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const invitationId = uuidSchema.parse(params.id);

  await revokeShopInvitation(actor, invitationId);
  return ok({ revoked: true, id: invitationId }, 200, requestId);
});
