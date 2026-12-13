import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { shopReportFilterSchema } from "@/lib/validation/follow-up";
import { getShopReportsAnalytics } from "@/services/shop-reports.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_REPORTS_VIEW");
  const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filter = shopReportFilterSchema.parse(rawParams);
  const report = await getShopReportsAnalytics(context, filter);
  return ok(report, 200, requestId);
});
