import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  assertNoMasterSpecTampering,
  createReservationSchema,
  stockReservationFilterSchema,
} from "@/lib/validation/inventory";
import { createShopStockReservation, listShopReservations } from "@/services/shop-stock.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const url = new URL(request.url);
  const filter = stockReservationFilterSchema.parse({
    status: url.searchParams.get("status") ?? "ALL",
    inventoryId: url.searchParams.get("inventoryId") || undefined,
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "20",
  });

  const result = await listShopReservations(context, filter);
  return ok(result, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop_stock_reserve", context.userId),
    40,
    60_000,
  );

  const rawBody: unknown = await request.json();
  assertNoMasterSpecTampering(rawBody);

  const input = createReservationSchema.parse(rawBody);
  const created = await createShopStockReservation(context, input);
  return ok(created, 201, requestId);
});
