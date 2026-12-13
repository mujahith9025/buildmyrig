import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { shopMemberUpdateSchema } from "@/lib/validation/shop";
import { removeShopMember, updateShopMember } from "@/services/shop.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_MEMBERS_MANAGE");
  const memberId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const input = shopMemberUpdateSchema.parse(rawBody);
  const members = await updateShopMember(context, memberId, input);
  return ok(members, 200, requestId);
});

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_MEMBERS_MANAGE");
  const memberId = uuidSchema.parse(params.id);

  const members = await removeShopMember(context, memberId);
  return ok(members, 200, requestId);
});
