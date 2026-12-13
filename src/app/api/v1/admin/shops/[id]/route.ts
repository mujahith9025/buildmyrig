import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { uuidSchema } from "@/lib/validation/common";
import { getShopDetailForAdmin } from "@/services/admin.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  await requireSuperAdmin();
  const shopId = uuidSchema.parse(params.id);
  const detail = await getShopDetailForAdmin(shopId);
  return ok(detail, 200, requestId);
});
