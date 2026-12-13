import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { adminUserFilterSchema } from "@/lib/validation/admin";
import { listUsersForAdmin } from "@/services/admin.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  await requireSuperAdmin();
  const url = new URL(request.url);
  const filter = adminUserFilterSchema.parse({
    role: url.searchParams.get("role") ?? "ALL",
    status: url.searchParams.get("status") ?? "ALL",
    q: url.searchParams.get("q") ?? undefined,
  });

  const users = await listUsersForAdmin(filter);
  return ok(users, 200, requestId);
});
