import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { assertNoCommercialFields, componentUpsertSchema } from "@/lib/validation/catalogue";
import { createOrProposeComponent } from "@/services/catalogue.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const actor = await requireShopPermission("SHOP_INVENTORY_MANAGE");

  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  const input = componentUpsertSchema.parse(rawBody);

  // Shop proposals strictly enter PENDING_APPROVAL and is_active = false until Super Admin approval
  const proposed = await createOrProposeComponent(actor, input, { isShopProposal: true });
  return ok(proposed, 201, requestId);
});
