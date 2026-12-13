import type { Metadata } from "next";
import { GlobalSearchResultsClient } from "@/components/shared/global-search-results-client";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { listCategories } from "@/services/category.service";
import { searchPlatform } from "@/services/search.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search Hardware & Approved Shops",
  description:
    "Search verified PC components, technical specs, approved local shops, and your saved builds on BuildMyRig.",
};

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CustomerGlobalSearchPage({ searchParams }: SearchPageProps) {
  const [rawParams, authContext, catRes] = await Promise.all([
    searchParams,
    getAuthenticatedContext().catch(() => null),
    listCategories({ includeInactive: false }).catch(() => ({
      configured: false,
      categories: [],
    })),
  ]);

  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === "string") flat[k] = v;
  }

  const initialData = await searchPlatform(authContext, flat);

  return (
    <GlobalSearchResultsClient
      basePath="/search"
      heading="Global BuildMyRig Search"
      subheading="Discover approved computer shops, PC component specs, hardware categories, and your authorized builds or enquiries."
      initialData={initialData}
      initialCategory={flat.category ?? ""}
      categories={catRes.categories.map((c) => ({ slug: c.slug, name: c.name }))}
    />
  );
}
