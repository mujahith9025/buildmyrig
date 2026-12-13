import { AdminUsersClient } from "@/components/admin/admin-users-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listUsersForAdmin } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });

  let users: Awaited<ReturnType<typeof listUsersForAdmin>> | null = null;
  try {
    users = await listUsersForAdmin({ role: "ALL", status: "ALL" });
  } catch {
    users = null;
  }

  if (!users) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load User Directory</AlertTitle>
        <AlertDescription>
          Verify Supabase service-role credentials and Phase 13 migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return <AdminUsersClient initialUsers={users} />;
}
