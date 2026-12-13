import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { assertNoPriceSearchParams } from "@/lib/validation/catalogue";
import { compareComponentsQuerySchema } from "@/lib/validation/comparison";
import { compareCatalogueComponents } from "@/services/comparison.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const url = new URL(request.url);
  assertNoPriceSearchParams(url.searchParams);

  const rawIds = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const input = compareComponentsQuerySchema.parse({
    ids: rawIds,
    shop: url.searchParams.get("shop") || undefined,
    buildId: url.searchParams.get("buildId") || undefined,
  });

  let authContext = null;
  try {
    authContext = await getAuthenticatedContext();
  } catch {
    authContext = null;
  }

  const report = await compareCatalogueComponents(input, authContext);
  return ok(report, 200, requestId);
});
