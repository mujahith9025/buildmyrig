import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import { listMasterCatalogueForShop } from "@/services/shop-inventory.service";
import { z } from "zod";

const masterBrowseSchema = z
  .object({
    categoryId: uuidSchema.optional(),
    q: safeSearchQuerySchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(36).default(18),
  })
  .strip();

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  const url = new URL(request.url);
  const filter = masterBrowseSchema.parse({
    categoryId: url.searchParams.get("categoryId") || undefined,
    q: url.searchParams.get("q") || undefined,
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "18",
  });

  const result = await listMasterCatalogueForShop(context, filter);
  return ok(result, 200, requestId);
});
