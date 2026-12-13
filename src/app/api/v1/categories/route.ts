import { ok, withApiHandler } from "@/lib/api/response";
import { CACHE_HEADERS } from "@/lib/cache/public-cache";
import { listCategories } from "@/services/category.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const result = await listCategories({ includeInactive: false });
  const response = ok(result, 200, requestId);
  response.headers.set("Cache-Control", CACHE_HEADERS.PUBLIC_STANDARD);
  return response;
});
