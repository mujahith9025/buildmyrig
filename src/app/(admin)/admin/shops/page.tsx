import { AdminShopsClient } from "@/components/admin/admin-shops-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { adminShopFilterSchema } from "@/lib/validation/admin";
import { listShopInvitations, listShopsForAdmin } from "@/services/admin.service";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ status?: string; q?: string }>;
}

export default async function AdminShopsPage({ searchParams }: PageProps) {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });
  const params = await searchParams;
  const parsedFilter = adminShopFilterSchema.parse({
    status: params.status ?? "ALL",
    q: params.q,
  });

  let data: {
    shops: Awaited<ReturnType<typeof listShopsForAdmin>>;
    invitations: Awaited<ReturnType<typeof listShopInvitations>>;
  } | null = null;

  try {
    const [shops, invitations] = await Promise.all([
      listShopsForAdmin(parsedFilter),
      listShopInvitations(),
    ]);
    data = { shops, invitations };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Shop Management</AlertTitle>
        <AlertDescription>
          Verify Supabase service-role credentials and Phase 13 migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <AdminShopsClient
      initialShops={data.shops}
      initialInvitations={data.invitations}
      initialStatus={parsedFilter.status}
    />
  );
}
