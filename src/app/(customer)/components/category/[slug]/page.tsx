import { notFound } from "next/navigation";
import { PublicCatalogueClient } from "@/components/customer/public-catalogue-client";
import { publicCatalogueQuerySchema } from "@/lib/validation/catalogue";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import { listPublicCatalogueComponents } from "@/services/catalogue.service";
import { listCategories } from "@/services/category.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; page?: string; shop?: string; sort?: string }>;
}

export default async function ComponentCategoryPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const parsedSlug = publicShopSlugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    notFound();
  }

  const query = await searchParams;
  const requestedShopSlug = query.shop?.trim() || undefined;

  const [catRes, selection] = await Promise.all([
    listCategories({ includeInactive: false }),
    getPersistedShopSelection({ requestedShopSlug }).catch(() => null),
  ]);

  const matchedCategory = catRes.categories.find((c) => c.slug === parsedSlug.data);
  if (catRes.configured && !matchedCategory) {
    notFound();
  }

  const resolvedShopSlug = selection?.selectedShop?.slug ?? undefined;
  const parsed = publicCatalogueQuerySchema.parse({
    category: parsedSlug.data,
    q: query.q,
    page: query.page ?? "1",
    sort: query.sort ?? "brand_asc",
    shop: resolvedShopSlug,
  });

  const catalogueRes = await listPublicCatalogueComponents(parsed);
  const categoryName = matchedCategory?.name ?? parsedSlug.data.replace(/-/g, " ");

  return (
    <PublicCatalogueClient
      categories={catRes.categories}
      initialResult={catalogueRes}
      initialCategorySlug={parsedSlug.data}
      lockedCategorySlug={parsedSlug.data}
      initialQuery={parsed.q ?? ""}
      pageTitle={`${categoryName} Components`}
      pageDescription={
        matchedCategory?.description ??
        `Browse approved ${categoryName} specifications and check availability with your selected BuildMyRig shop.`
      }
      activeShop={
        selection?.selectedShop
          ? { slug: selection.selectedShop.slug, name: selection.selectedShop.name }
          : null
      }
      shopNotFoundSlug={
        requestedShopSlug && !selection?.selectedShop ? requestedShopSlug : undefined
      }
    />
  );
}
