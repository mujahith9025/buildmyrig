import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { CACHE_HEADERS } from "@/lib/cache/public-cache";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import { getPublicShopBySlug } from "@/services/public-shop.service";
import { getPublicShopReviewsSummary } from "@/services/review.service";

export const GET = withApiHandler<{ slug: string }>(async (request, { requestId, params }) => {
  const rateKey = getClientRateLimitKey(request, "public-shop-reviews", params.slug);
  enforceRateLimit(rateKey, 60, 60_000);

  const slug = publicShopSlugSchema.parse(params.slug);
  const shop = await getPublicShopBySlug(slug);
  if (!shop) {
    throw new AppError("NOT_FOUND", "Shop profile not found or currently unavailable.", 404);
  }

  const sp = new URL(request.url).searchParams;
  const result = await getPublicShopReviewsSummary(shop.id, {
    rating: sp.get("rating") ?? undefined,
    sort: sp.get("sort") ?? undefined,
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });

  const response = ok(result, 200, requestId);
  response.headers.set("Cache-Control", CACHE_HEADERS.PUBLIC_STANDARD);
  return response;
});
