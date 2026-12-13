import { ok, withApiHandler } from "@/lib/api/response";
import { getSystemHealth } from "@/services/health.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const health = await getSystemHealth();
  return ok(health, 200, requestId);
});
