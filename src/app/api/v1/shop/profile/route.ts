import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { assertNoShopRestrictedKeys, shopProfileUpdateSchema } from "@/lib/validation/shop";
import { getOwnShopProfile, updateOwnShopProfile } from "@/services/shop.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const view = await getOwnShopProfile(context);
  return ok(view, 200, requestId);
});

export const PATCH = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_PROFILE_EDIT");

  const rawBody: unknown = await request.json();
  assertNoShopRestrictedKeys(rawBody);

  const input = shopProfileUpdateSchema.parse(rawBody);
  const updated = await updateOwnShopProfile(context, input);
  return ok(updated, 200, requestId);
});
