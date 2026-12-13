import { AdminOverviewClient } from "@/components/admin/admin-overview-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getAdminComprehensiveAnalytics } from "@/services/admin-analytics.service";
import { getAdminDashboardOverview } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const actor = await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });

  let overview: Awaited<ReturnType<typeof getAdminDashboardOverview>> | null = null;
  let comprehensive: Awaited<ReturnType<typeof getAdminComprehensiveAnalytics>> | null = null;
  try {
    [overview, comprehensive] = await Promise.all([
      getAdminDashboardOverview(),
      getAdminComprehensiveAnalytics(actor, { range: "ALL" }).catch(() => null),
    ]);
  } catch {
    overview = null;
  }

  if (!overview) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Admin Overview</AlertTitle>
        <AlertDescription>
          Verify Supabase service-role connectivity and Phase 13 migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <AdminOverviewClient
      initialOverview={overview}
      advancedOverview={comprehensive?.overview ?? null}
    />
  );
}
