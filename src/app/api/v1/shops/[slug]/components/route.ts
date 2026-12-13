import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertNoPriceSearchParams } from "@/lib/validation/catalogue";
import { customerShopCatalogueQuerySchema } from "@/lib/validation/inventory";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import { listShopAvailableComponents } from "@/services/customer-availability.service";

export const GET = withApiHandler<{ slug: string }>(async (request, { requestId, params }) => {
  const shopSlug = publicShopSlugSchema.parse(params.slug);
  const url = new URL(request.url);
  assertNoPriceSearchParams(url.searchParams);

  const filter = customerShopCatalogueQuerySchema.parse({
    category: url.searchParams.get("category") || undefined,
    brand: url.searchParams.get("brand") || undefined,
    socket: url.searchParams.get("socket") || undefined,
    ddr: url.searchParams.get("ddr") || undefined,
    formFactor: url.searchParams.get("formFactor") || undefined,
    q: url.searchParams.get("q") || undefined,
    includeOutOfStock: url.searchParams.get("includeOutOfStock") ?? "false",
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "18",
  });

  const result = await listShopAvailableComponents(shopSlug, filter);
  if (!result) {
    return ok(
      {
        configured: false,
        shop: { id: "", slug: shopSlug, name: shopSlug },
        items: [],
        pagination: { page: 1, pageSize: filter.pageSize, total: 0, totalPages: 1 },
      },
      200,
      requestId,
    );
  }

  return ok(result, 200, requestId);
});

export type ShopPublicError = AppError;
