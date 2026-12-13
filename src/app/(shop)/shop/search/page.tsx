import { GlobalSearchResultsClient } from "@/components/shared/global-search-results-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { searchPlatform } from "@/services/search.service";

export const dynamic = "force-dynamic";

interface ShopSearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ShopGlobalSearchPage({ searchParams }: ShopSearchPageProps) {
  const [context, rawParams] = await Promise.all([
    requirePageAccess(["SHOP_OWNER"], { loginPath: "/shop/login", requireApprovedShop: true }),
    searchParams,
  ]);

  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === "string") flat[k] = v;
  }

  const initialData = await searchPlatform(context, flat);

  return (
    <GlobalSearchResultsClient
      basePath="/shop/search"
      heading="Shop Operations Search"
      subheading="Search enquiries, shop-authorized customers, stock inventory, follow-ups, and approved hardware specifications."
      initialData={initialData}
      initialCategory={flat.category ?? ""}
    />
  );
}
