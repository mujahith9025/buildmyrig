import { AdminReviewsClient } from "@/components/admin/admin-reviews-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listAdminReviewsForModeration } from "@/services/review.service";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const actor = await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" });
  const initialData = await listAdminReviewsForModeration(actor, { page: 1, pageSize: 15 });
  return (
    <AdminReviewsClient
      initialReviews={initialData.reviews}
      initialAnalytics={initialData.analytics}
      initialPagination={initialData.pagination}
    />
  );
}
