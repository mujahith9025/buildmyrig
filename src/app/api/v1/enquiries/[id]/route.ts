import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { getCustomerEnquiryDetail } from "@/services/enquiry.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  const context = await requireRole(["CUSTOMER"]);
  const detail = await getCustomerEnquiryDetail(context, params.id);
  return ok(detail, 200, requestId);
});
