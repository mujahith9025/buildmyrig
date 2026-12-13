import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getAdminDashboardOverview } from "@/services/admin.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  await requireSuperAdmin();
  const overview = await getAdminDashboardOverview();
  return ok(overview, 200, requestId);
});
