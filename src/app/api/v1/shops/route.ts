import { ok, withApiHandler } from "@/lib/api/response";
import { CACHE_HEADERS } from "@/lib/cache/public-cache";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { publicShopListQuerySchema } from "@/lib/validation/shop";
import { listPublicApprovedShops } from "@/services/public-shop.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  await enforceDistributedRateLimit(getClientRateLimitKey(request, "public-shops"), 120, 60_000);
  const url = new URL(request.url);
  const filter = publicShopListQuerySchema.parse({
    q: url.searchParams.get("q") ?? undefined,
    city: url.searchParams.get("city") ?? undefined,
    fulfillment: url.searchParams.get("fulfillment") ?? "ALL",
    sort: url.searchParams.get("sort") ?? "name_asc",
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "12",
  });

  const result = await listPublicApprovedShops(filter);
  const response = ok(result, 200, requestId);
  response.headers.set("Cache-Control", CACHE_HEADERS.PUBLIC_SHORT);
  return response;
});
