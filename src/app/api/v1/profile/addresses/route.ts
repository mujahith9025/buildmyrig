import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { customerAddressSchema } from "@/lib/validation/auth";
import { listCustomerAddresses, saveCustomerAddress } from "@/services/profile.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await getAuthenticatedContext();
  const addresses = await listCustomerAddresses(context.userId);
  return ok(addresses, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await getAuthenticatedContext();

  const rawBody: unknown = await request.json();
  const input = customerAddressSchema.parse(rawBody);
  const addresses = await saveCustomerAddress(context.userId, input);
  return ok(addresses, 201, requestId);
});
