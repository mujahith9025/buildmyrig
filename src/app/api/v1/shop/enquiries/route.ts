import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { shopEnquiryFilterSchema } from "@/lib/validation/shop-enquiry";
import { listShopEnquiries } from "@/services/shop-enquiry.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_ENQUIRY_VIEW");
  const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filter = shopEnquiryFilterSchema.parse(rawParams);
  const result = await listShopEnquiries(context, filter);
  return ok(result, 200, requestId);
});
