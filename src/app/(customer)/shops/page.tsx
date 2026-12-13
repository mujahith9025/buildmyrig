import { PublicShopsClient } from "@/components/customer/public-shops-client";
import { publicShopListQuerySchema } from "@/lib/validation/shop";
import { listPublicApprovedShops } from "@/services/public-shop.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    city?: string;
    fulfillment?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function ShopsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filter = publicShopListQuerySchema.parse({
    q: params.q,
    city: params.city,
    fulfillment: params.fulfillment ?? "ALL",
    sort: params.sort ?? "name_asc",
    page: params.page ?? "1",
    pageSize: "12",
  });

  const [result, selection] = await Promise.all([
    listPublicApprovedShops(filter),
    getPersistedShopSelection().catch(() => null),
  ]);

  return (
    <PublicShopsClient
      configured={result.configured}
      initialShops={result.shops}
      initialCities={result.availableCities}
      initialPagination={result.pagination}
      initialSelectedShopSlug={selection?.selectedShop?.slug ?? null}
      initialSelectedShopName={selection?.selectedShop?.name ?? null}
      initialFilters={{
        q: filter.q ?? "",
        city: filter.city ?? "",
        fulfillment: filter.fulfillment,
        sort: filter.sort,
      }}
    />
  );
}
