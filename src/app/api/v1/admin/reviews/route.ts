import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { listAdminReviewsForModeration } from "@/services/review.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const actor = await requireSuperAdmin();
  const sp = new URL(request.url).searchParams;
  const result = await listAdminReviewsForModeration(actor, {
    status: sp.get("status") ?? undefined,
    shopId: sp.get("shopId") ?? undefined,
    q: sp.get("q") ?? undefined,
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });
  return ok(result, 200, requestId);
});
