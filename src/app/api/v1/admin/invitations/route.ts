import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { createInvitationSchema } from "@/lib/validation/admin";
import { createShopInvitation, listShopInvitations } from "@/services/admin.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  await requireSuperAdmin();
  const invitations = await listShopInvitations();
  return ok(invitations, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();

  const rawBody: unknown = await request.json();
  const input = createInvitationSchema.parse(rawBody);
  const result = await createShopInvitation(actor, input);
  return ok(result, 201, requestId);
});
