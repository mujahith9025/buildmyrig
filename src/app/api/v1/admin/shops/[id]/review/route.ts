import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { shopLifecycleActionSchema } from "@/lib/validation/admin";
import { uuidSchema } from "@/lib/validation/common";
import { reviewShopApplication } from "@/services/admin.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const shopId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const input = shopLifecycleActionSchema.parse(rawBody);
  const result = await reviewShopApplication(actor, shopId, input);
  return ok(result, 200, requestId);
});
