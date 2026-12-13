import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { csvImportRequestSchema } from "@/lib/validation/inventory";
import { processShopInventoryCsvImport } from "@/services/shop-stock.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  enforceRateLimit(
    getClientRateLimitKey(request, "shop_inventory_import", context.userId),
    15,
    60_000,
  );

  const rawBody: unknown = await request.json();
  const input = csvImportRequestSchema.parse(rawBody);
  const result = await processShopInventoryCsvImport(context, input);
  return ok(result, 200, requestId);
});
