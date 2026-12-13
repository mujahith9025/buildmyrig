import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  addShopComponentSchema,
  assertNoMasterSpecTampering,
  shopInventoryFilterSchema,
} from "@/lib/validation/inventory";
import { addMasterComponentToShop, listShopInventory } from "@/services/shop-inventory.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const url = new URL(request.url);
  const filter = shopInventoryFilterSchema.parse({
    categoryId: url.searchParams.get("categoryId") || undefined,
    brand: url.searchParams.get("brand") || undefined,
    availabilityStatus: url.searchParams.get("availabilityStatus") ?? "ALL",
    stockStatus: url.searchParams.get("stockStatus") ?? "ALL",
    lowStockOnly: url.searchParams.get("lowStockOnly") ?? "false",
    enabledOnly: url.searchParams.get("enabledOnly") ?? "false",
    q: url.searchParams.get("q") || undefined,
    sort: url.searchParams.get("sort") ?? "updated_desc",
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "20",
  });

  const result = await listShopInventory(context, filter);
  return ok(result, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");

  const rawBody: unknown = await request.json();
  assertNoMasterSpecTampering(rawBody);

  const input = addShopComponentSchema.parse(rawBody);
  const created = await addMasterComponentToShop(context, input);
  return ok(created, 201, requestId);
});
