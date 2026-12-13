import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { shopReportFilterSchema } from "@/lib/validation/follow-up";
import { getAdminPlatformEnquiryAnalytics } from "@/services/admin.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const actor = await requireSuperAdmin();
  const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filter = shopReportFilterSchema.parse(rawParams);
  const analytics = await getAdminPlatformEnquiryAnalytics(actor, filter);
  return ok(analytics, 200, requestId);
});
