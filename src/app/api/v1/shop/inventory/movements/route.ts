import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { stockMovementFilterSchema } from "@/lib/validation/inventory";
import { listShopStockMovements } from "@/services/shop-stock.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const url = new URL(request.url);
  const filter = stockMovementFilterSchema.parse({
    inventoryId: url.searchParams.get("inventoryId") || undefined,
    movementType: url.searchParams.get("movementType") ?? "ALL",
    q: url.searchParams.get("q") || undefined,
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "20",
  });

  const result = await listShopStockMovements(context, filter);
  return ok(result, 200, requestId);
});
