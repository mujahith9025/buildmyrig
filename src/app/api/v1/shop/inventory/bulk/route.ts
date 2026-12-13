import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { assertNoMasterSpecTampering, bulkInventoryUpdateSchema } from "@/lib/validation/inventory";
import { applyBulkInventoryUpdate } from "@/services/shop-stock.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop_inventory_bulk", context.userId),
    20,
    60_000,
  );

  const rawBody: unknown = await request.json();
  assertNoMasterSpecTampering(rawBody);

  const input = bulkInventoryUpdateSchema.parse(rawBody);
  const result = await applyBulkInventoryUpdate(context, input);
  return ok(result, 200, requestId);
});
