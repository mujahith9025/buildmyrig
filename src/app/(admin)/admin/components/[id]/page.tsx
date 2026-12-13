import { AdminComponentDetailClient } from "@/components/admin/admin-component-detail-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { uuidSchema } from "@/lib/validation/common";
import { getComponentDetailForAdmin } from "@/services/catalogue.service";
import { listCategories } from "@/services/category.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminComponentDetailPage({ params }: PageProps) {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });
  const { id } = await params;

  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) {
    return (
      <Alert variant="error">
        <AlertTitle>Invalid Component ID</AlertTitle>
        <AlertDescription>Expected a valid component UUID.</AlertDescription>
      </Alert>
    );
  }

  let data: {
    comp: Awaited<ReturnType<typeof getComponentDetailForAdmin>>;
    categories: Awaited<ReturnType<typeof listCategories>>["categories"];
  } | null = null;

  try {
    const [comp, catRes] = await Promise.all([
      getComponentDetailForAdmin(parsed.data),
      listCategories({ includeInactive: true }),
    ]);
    data = { comp, categories: catRes.categories };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <Alert variant="error">
        <AlertTitle>Component Record Unavailable</AlertTitle>
        <AlertDescription>The requested component record could not be loaded.</AlertDescription>
      </Alert>
    );
  }

  return <AdminComponentDetailClient initialComponent={data.comp} categories={data.categories} />;
}
