import { AdminComponentsClient } from "@/components/admin/admin-components-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listComponentsForAdmin } from "@/services/catalogue.service";
import { listCategories } from "@/services/category.service";

export const dynamic = "force-dynamic";

export default async function AdminComponentsPage() {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });

  let data: {
    result: Awaited<ReturnType<typeof listComponentsForAdmin>>;
    categories: Awaited<ReturnType<typeof listCategories>>["categories"];
  } | null = null;

  try {
    const [result, catRes] = await Promise.all([
      listComponentsForAdmin({ approvalStatus: "ALL", page: 1, pageSize: 20 }),
      listCategories({ includeInactive: true }),
    ]);
    data = { result, categories: catRes.categories };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Master Component Catalogue</AlertTitle>
        <AlertDescription>
          Verify Supabase credentials and Phase 15 catalogue migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return <AdminComponentsClient initialResult={data.result} categories={data.categories} />;
}
