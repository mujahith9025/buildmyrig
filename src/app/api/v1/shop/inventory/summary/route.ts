import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { getShopInventoryDashboard } from "@/services/shop-inventory.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const summary = await getShopInventoryDashboard(context);
  return ok(summary, 200, requestId);
});
