import { AdminComprehensiveAnalyticsClient } from "@/components/admin/admin-comprehensive-analytics-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getAdminComprehensiveAnalytics } from "@/services/admin-analytics.service";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const actor = await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });
  const initialData = await getAdminComprehensiveAnalytics(actor, { range: "LAST_30_DAYS" });
  return <AdminComprehensiveAnalyticsClient initialData={initialData} defaultTab="overview" />;
}
