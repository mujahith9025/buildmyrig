import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { uuidSchema } from "@/lib/validation/common";
import { getFinalBuildSummary } from "@/services/build-summary.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(params.id);
  const summary = await getFinalBuildSummary(context, buildId);
  return ok(summary, 200, requestId);
});
