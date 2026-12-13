import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { removeCustomerAddress } from "@/services/profile.service";

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await getAuthenticatedContext();
  const addressId = uuidSchema.parse(params.id);

  await removeCustomerAddress(context.userId, addressId);
  return ok({ deleted: true, id: addressId }, 200, requestId);
});
