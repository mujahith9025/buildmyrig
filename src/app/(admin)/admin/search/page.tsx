import { GlobalSearchResultsClient } from "@/components/shared/global-search-results-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { searchPlatform } from "@/services/search.service";

export const dynamic = "force-dynamic";

interface AdminSearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminGlobalSearchPage({ searchParams }: AdminSearchPageProps) {
  const [actor, rawParams] = await Promise.all([
    requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" }),
    searchParams,
  ]);

  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === "string") flat[k] = v;
  }

  const initialData = await searchPlatform(actor, flat);

  return (
    <GlobalSearchResultsClient
      basePath="/admin/search"
      heading="Platform Governance Search"
      subheading="Search shops, platform users, master hardware components, categories, and enquiries across BuildMyRig."
      initialData={initialData}
      initialCategory={flat.category ?? ""}
    />
  );
}
