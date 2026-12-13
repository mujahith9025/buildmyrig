import { PublicCatalogueClient } from "@/components/customer/public-catalogue-client";
import { publicCatalogueQuerySchema } from "@/lib/validation/catalogue";
import { listPublicCatalogueComponents } from "@/services/catalogue.service";
import { listCategories } from "@/services/category.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    category?: string;
    q?: string;
    page?: string;
    shop?: string;
    sort?: string;
  }>;
}

export default async function ComponentsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const requestedShopSlug = params.shop?.trim() || undefined;
  const selection = await getPersistedShopSelection({ requestedShopSlug }).catch(() => null);
  const resolvedShopSlug = selection?.selectedShop?.slug ?? undefined;

  const parsed = publicCatalogueQuerySchema.parse({
    category: params.category,
    q: params.q,
    page: params.page ?? "1",
    sort: params.sort ?? "brand_asc",
    shop: resolvedShopSlug,
  });

  const [catRes, catalogueRes] = await Promise.all([
    listCategories({ includeInactive: false }),
    listPublicCatalogueComponents(parsed),
  ]);

  const activeShop = selection?.selectedShop
    ? { slug: selection.selectedShop.slug, name: selection.selectedShop.name }
    : null;

  return (
    <PublicCatalogueClient
      categories={catRes.categories}
      initialResult={catalogueRes}
      initialCategorySlug={parsed.category ?? ""}
      initialQuery={parsed.q ?? ""}
      activeShop={activeShop}
      shopNotFoundSlug={
        requestedShopSlug && !selection?.selectedShop ? requestedShopSlug : undefined
      }
    />
  );
}
