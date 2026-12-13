import { CompareWorkspaceClient } from "@/components/customer/compare-workspace-client";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import type { BuildComparisonReport, ComponentComparisonResult } from "@/lib/comparison/engine";
import { uuidSchema } from "@/lib/validation/common";
import { listCustomerSavedBuilds } from "@/services/builder.service";
import { listPublicCatalogueComponents } from "@/services/catalogue.service";
import { listCategories } from "@/services/category.service";
import {
  compareCatalogueComponents,
  compareCustomerSavedBuilds,
  listCustomerSavedComparisons,
  type SavedComparisonDto,
} from "@/services/comparison.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface ComparePageProps {
  searchParams: Promise<{
    tab?: string;
    category?: string;
    ids?: string;
    buildIds?: string;
    shop?: string;
  }>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const initialTab = params.tab === "builds" || params.buildIds ? "builds" : "components";
  const initialCategory = params.category?.trim() || "processor";

  let authContext = null;
  try {
    authContext = await getAuthenticatedContext();
  } catch {
    authContext = null;
  }

  const isCustomer = authContext?.role === "CUSTOMER";
  const selection = await getPersistedShopSelection({
    requestedShopSlug: params.shop?.trim() || undefined,
  }).catch(() => null);
  const activeShop = selection?.selectedShop
    ? { slug: selection.selectedShop.slug, name: selection.selectedShop.name }
    : null;

  const [catRes, catalogueRes, savedBuilds, savedComparisons] = await Promise.all([
    listCategories({ includeInactive: false }).catch(() => ({ categories: [] })),
    listPublicCatalogueComponents({
      category: initialCategory,
      shop: activeShop?.slug,
      pageSize: 24,
    }).catch(() => ({ items: [] })),
    isCustomer && authContext
      ? listCustomerSavedBuilds(authContext).catch(() => [])
      : Promise.resolve([]),
    isCustomer && authContext
      ? listCustomerSavedComparisons(authContext).catch(() => [] as SavedComparisonDto[])
      : Promise.resolve([] as SavedComparisonDto[]),
  ]);

  const parsedCompIds = (params.ids ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => uuidSchema.safeParse(s).success)
    .slice(0, 4);

  const parsedBuildIds = (params.buildIds ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => uuidSchema.safeParse(s).success)
    .slice(0, 4);

  let initialComponentReport: ComponentComparisonResult | null = null;
  let initialBuildReport: BuildComparisonReport | null = null;
  let initialError: string | null = null;

  if (parsedCompIds.length >= 2) {
    try {
      initialComponentReport = await compareCatalogueComponents(
        { ids: parsedCompIds, shop: activeShop?.slug },
        authContext,
      );
    } catch (err) {
      initialError = err instanceof Error ? err.message : "Unable to load component comparison.";
    }
  }

  if (parsedBuildIds.length >= 2 && isCustomer && authContext) {
    try {
      initialBuildReport = await compareCustomerSavedBuilds(authContext, {
        buildIds: parsedBuildIds,
      });
    } catch (err) {
      initialError = err instanceof Error ? err.message : "Unable to load build comparison.";
    }
  }

  return (
    <CompareWorkspaceClient
      categories={catRes.categories}
      savedBuilds={savedBuilds}
      isCustomerAuthenticated={isCustomer}
      activeShop={activeShop}
      initialTab={initialTab}
      initialCategorySlug={initialComponentReport?.category.slug ?? initialCategory}
      initialCatalogItems={catalogueRes.items}
      initialComponentReport={initialComponentReport}
      initialBuildReport={initialBuildReport}
      initialSavedComparisons={savedComparisons}
      initialError={initialError}
    />
  );
}
