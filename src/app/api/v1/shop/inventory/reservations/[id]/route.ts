import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { releaseReservationSchema } from "@/lib/validation/inventory";
import { updateShopStockReservationStatus } from "@/services/shop-stock.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  const reservationId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const input = releaseReservationSchema.parse(rawBody);
  const updated = await updateShopStockReservationStatus(context, reservationId, input);
  return ok(updated, 200, requestId);
});
