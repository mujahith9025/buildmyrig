import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { shopMemberAddSchema } from "@/lib/validation/shop";
import { addShopMemberByEmail, listShopMembers } from "@/services/shop.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const members = await listShopMembers(context);
  return ok(members, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_MEMBERS_MANAGE");

  const rawBody: unknown = await request.json();
  const input = shopMemberAddSchema.parse(rawBody);
  const members = await addShopMemberByEmail(context, input);
  return ok(members, 201, requestId);
});
