import { getAuthenticatedContext } from "@/lib/auth/guards";
import { ok, withApiHandler } from "@/lib/api/response";
import { CACHE_HEADERS } from "@/lib/cache/public-cache";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { searchPlatform } from "@/services/search.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  let context = null;
  try {
    context = await getAuthenticatedContext();
  } catch {
    context = null;
  }

  const rateKey = getClientRateLimitKey(request, "global-search", context?.userId ?? "anon");
  await enforceDistributedRateLimit(rateKey, 90, 60_000);

  const sp = new URL(request.url).searchParams;
  const result = await searchPlatform(context, {
    q: sp.get("q") ?? "",
    scope: sp.get("scope") ?? "ALL",
    sort: sp.get("sort") ?? "relevance",
    category: sp.get("category") ?? undefined,
    mode: sp.get("mode") ?? "full",
    page: sp.get("page") ?? "1",
    pageSize: sp.get("pageSize") ?? "12",
  });

  const response = ok(result, 200, requestId);
  response.headers.set(
    "Cache-Control",
    result.role === "PUBLIC" ? CACHE_HEADERS.PUBLIC_SHORT : CACHE_HEADERS.PRIVATE_NO_STORE,
  );
  return response;
});
