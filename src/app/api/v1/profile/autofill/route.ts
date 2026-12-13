import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { getCustomerEnquiryAutofill } from "@/services/profile.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await getAuthenticatedContext();
  const autofill = await getCustomerEnquiryAutofill(context.userId);
  return ok(autofill, 200, requestId);
});
