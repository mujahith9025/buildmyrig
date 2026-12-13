import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { listCustomerNotifications } from "@/services/notification.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireRole(["CUSTOMER"]);
  const { searchParams } = new URL(request.url);
  const unreadOnly = searchParams.get("unreadOnly") === "true";
  const rawLimit = Number(searchParams.get("limit") ?? "30");
  const limit = Number.isFinite(rawLimit) ? rawLimit : 30;

  const result = await listCustomerNotifications(context, { unreadOnly, limit });
  return ok(result, 200, requestId);
});
