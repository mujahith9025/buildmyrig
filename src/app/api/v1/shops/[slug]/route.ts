import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import { getPublicShopBySlug } from "@/services/public-shop.service";

export const GET = withApiHandler<{ slug: string }>(async (_request, { requestId, params }) => {
  const slug = publicShopSlugSchema.parse(params.slug);
  const shop = await getPublicShopBySlug(slug);

  if (!shop) {
    throw new AppError("NOT_FOUND", "Shop profile not found or currently unavailable.", 404);
  }

  return ok(shop, 200, requestId);
});
