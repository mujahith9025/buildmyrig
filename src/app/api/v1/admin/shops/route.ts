import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { adminShopFilterSchema } from "@/lib/validation/admin";
import { listShopsForAdmin } from "@/services/admin.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  await requireSuperAdmin();
  const url = new URL(request.url);
  const filter = adminShopFilterSchema.parse({
    status: url.searchParams.get("status") ?? "ALL",
    q: url.searchParams.get("q") ?? undefined,
  });

  const shops = await listShopsForAdmin(filter);
  return ok(shops, 200, requestId);
});
