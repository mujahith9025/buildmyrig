import { AdminAuditLogsClient } from "@/components/admin/admin-audit-logs-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listAdminAuditLogsFiltered } from "@/services/admin-analytics.service";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const actor = await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });

  let pageData: Awaited<ReturnType<typeof listAdminAuditLogsFiltered>> | null = null;
  try {
    pageData = await listAdminAuditLogsFiltered(actor, { page: 1, pageSize: 25 });
  } catch {
    pageData = null;
  }

  if (!pageData) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Audit Logs</AlertTitle>
        <AlertDescription>
          Verify Supabase service-role credentials and Phase 13 migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return <AdminAuditLogsClient initialPage={pageData} />;
}
