import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  assertNoMasterSpecTampering,
  stockAdjustmentSchema,
  thresholdUpdateSchema,
} from "@/lib/validation/inventory";
import { adjustShopStockQuantity, updateShopStockThresholds } from "@/services/shop-stock.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  enforceRateLimit(getClientRateLimitKey(request, "shop_stock_adjust", context.userId), 60, 60_000);

  const rawBody: unknown = await request.json();
  assertNoMasterSpecTampering(rawBody);

  const input = stockAdjustmentSchema.parse(rawBody);
  const updated = await adjustShopStockQuantity(context, input);
  return ok(updated, 200, requestId);
});

export const PATCH = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop_stock_threshold", context.userId),
    60,
    60_000,
  );

  const rawBody: unknown = await request.json();
  assertNoMasterSpecTampering(rawBody);

  const input = thresholdUpdateSchema.parse(rawBody);
  const updated = await updateShopStockThresholds(context, input);
  return ok(updated, 200, requestId);
});
