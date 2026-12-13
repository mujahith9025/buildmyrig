import { AdminCategoriesClient } from "@/components/admin/admin-categories-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listCategories } from "@/services/category.service";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });

  let categories: Awaited<ReturnType<typeof listCategories>>["categories"] | null = null;
  try {
    const res = await listCategories({ includeInactive: true });
    categories = res.categories;
  } catch {
    categories = null;
  }

  if (!categories) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Component Categories</AlertTitle>
        <AlertDescription>
          Verify Supabase credentials and Phase 15 migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return <AdminCategoriesClient initialCategories={categories} />;
}
