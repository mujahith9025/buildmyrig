import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { getShopEnquiryDashboardMetrics } from "@/services/shop-enquiry.service";
import { getShopDashboardSummary } from "@/services/shop.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const [summary, enquiryMetrics] = await Promise.all([
    getShopDashboardSummary(context),
    getShopEnquiryDashboardMetrics(context).catch(() => null),
  ]);
  return ok({ ...summary, enquiryMetrics }, 200, requestId);
});
