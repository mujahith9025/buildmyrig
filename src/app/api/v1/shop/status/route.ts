import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { shopOperationalStatusSchema } from "@/lib/validation/shop";
import { toggleShopOperationalStatus } from "@/services/shop.service";

export const PATCH = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_STATUS_TOGGLE");

  const rawBody: unknown = await request.json();
  const { isActive } = shopOperationalStatusSchema.parse(rawBody);
  const updated = await toggleShopOperationalStatus(context, isActive);
  return ok(updated, 200, requestId);
});
