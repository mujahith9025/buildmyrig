import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { listShopReviewsForOwner } from "@/services/review.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_REVIEW_VIEW");
  const sp = new URL(request.url).searchParams;
  const result = await listShopReviewsForOwner(context, {
    rating: sp.get("rating") ?? undefined,
    sort: sp.get("sort") ?? undefined,
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });
  return ok(result, 200, requestId);
});
