import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { assertNoMasterSpecTampering, updateShopComponentSchema } from "@/lib/validation/inventory";
import {
  removeShopInventoryItem,
  updateShopInventoryItem,
} from "@/services/shop-inventory.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  const shopComponentId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  assertNoMasterSpecTampering(rawBody);

  const input = updateShopComponentSchema.parse(rawBody);
  const updated = await updateShopInventoryItem(context, shopComponentId, input);
  return ok(updated, 200, requestId);
});

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  const shopComponentId = uuidSchema.parse(params.id);

  const result = await removeShopInventoryItem(context, shopComponentId);
  return ok(result, 200, requestId);
});
