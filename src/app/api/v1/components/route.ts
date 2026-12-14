import { cookies } from "next/headers";
import { ok, withApiHandler } from "@/lib/api/response";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { SHOP_SELECTION_COOKIE, parseShopSelectionCookie } from "@/lib/shop-selection";
import { assertNoPriceSearchParams, publicCatalogueQuerySchema } from "@/lib/validation/catalogue";
import { listPublicCatalogueComponents } from "@/services/catalogue.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "public-components"),
    120,
    60_000,
  );
  const url = new URL(request.url);
  assertNoPriceSearchParams(url.searchParams);

  const cookieStore = await cookies();
  const persistedSelection = parseShopSelectionCookie(
    cookieStore.get(SHOP_SELECTION_COOKIE)?.value,
  );

  const filter = publicCatalogueQuerySchema.parse({
    category: url.searchParams.get("category") || undefined,
    brand: url.searchParams.get("brand") || undefined,
    socket: url.searchParams.get("socket") || undefined,
    ddr: url.searchParams.get("ddr") || undefined,
    formFactor: url.searchParams.get("formFactor") || undefined,
    chipset: url.searchParams.get("chipset") || undefined,
    minCapacityGb: url.searchParams.get("minCapacityGb") || undefined,
    minWattage: url.searchParams.get("minWattage") || undefined,
    minVramGb: url.searchParams.get("minVramGb") || undefined,
    storageInterface: url.searchParams.get("storageInterface") || undefined,
    coolerType: url.searchParams.get("coolerType") || "ALL",
    availability: url.searchParams.get("availability") || "ALL",
    shop: url.searchParams.get("shop") || persistedSelection?.shopSlug || undefined,
    sort: url.searchParams.get("sort") || "brand_asc",
    q: url.searchParams.get("q") || undefined,
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "18",
  });

  const result = await listPublicCatalogueComponents(filter);
  return ok(result, 200, requestId);
});
