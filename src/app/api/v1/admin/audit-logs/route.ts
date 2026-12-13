import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { adminAuditFilterSchema } from "@/lib/validation/admin";
import { adminAuditLogAdvancedFilterSchema } from "@/lib/validation/admin-analytics";
import { listAdminAuditLogsFiltered } from "@/services/admin-analytics.service";
import { listAuditLogsForAdmin } from "@/services/admin.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const actor = await requireSuperAdmin();
  const url = new URL(request.url);
  if (url.searchParams.get("advanced") === "1") {
    const rawParams = Object.fromEntries(url.searchParams.entries());
    const filter = adminAuditLogAdvancedFilterSchema.parse(rawParams);
    const page = await listAdminAuditLogsFiltered(actor, filter);
    return ok(page, 200, requestId);
  }

  const filter = adminAuditFilterSchema.parse({
    action: url.searchParams.get("action") ?? undefined,
    entityType: url.searchParams.get("entityType") ?? undefined,
  });

  const logs = await listAuditLogsForAdmin(filter);
  return ok(logs, 200, requestId);
});
