import { AdminComprehensiveAnalyticsClient } from "@/components/admin/admin-comprehensive-analytics-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getAdminComprehensiveAnalytics } from "@/services/admin-analytics.service";

export const dynamic = "force-dynamic";

export default async function AdminShopPerformancePage() {
  const actor = await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });
  const initialData = await getAdminComprehensiveAnalytics(actor, { range: "ALL" });
  return <AdminComprehensiveAnalyticsClient initialData={initialData} defaultTab="shops" />;
}
