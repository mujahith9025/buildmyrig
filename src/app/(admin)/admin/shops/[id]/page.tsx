import { AdminShopDetailClient } from "@/components/admin/admin-shop-detail-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { uuidSchema } from "@/lib/validation/common";
import { getShopDetailForAdmin } from "@/services/admin.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminShopDetailPage({ params }: PageProps) {
  await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });
  const { id } = await params;

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return (
      <Alert variant="error">
        <AlertTitle>Invalid Shop Identifier</AlertTitle>
        <AlertDescription>The requested shop ID is not a valid UUID.</AlertDescription>
      </Alert>
    );
  }

  let detail: Awaited<ReturnType<typeof getShopDetailForAdmin>> | null = null;
  try {
    detail = await getShopDetailForAdmin(parsedId.data);
  } catch {
    detail = null;
  }

  if (!detail) {
    return (
      <Alert variant="error">
        <AlertTitle>Shop Record Unavailable</AlertTitle>
        <AlertDescription>The requested shop could not be loaded.</AlertDescription>
      </Alert>
    );
  }

  return <AdminShopDetailClient initialDetail={detail} />;
}
