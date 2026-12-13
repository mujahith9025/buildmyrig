import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { adminAnalyticsFilterSchema } from "@/lib/validation/admin-analytics";
import {
  getAdminComprehensiveAnalytics,
  invalidateAdminAnalyticsCache,
} from "@/services/admin-analytics.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const actor = await requireSuperAdmin();
  const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  if (rawParams.refresh === "1") {
    invalidateAdminAnalyticsCache();
  }
  const filter = adminAnalyticsFilterSchema.parse(rawParams);
  const analytics = await getAdminComprehensiveAnalytics(actor, filter);
  return ok(analytics, 200, requestId);
});
