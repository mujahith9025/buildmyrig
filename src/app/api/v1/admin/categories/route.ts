import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { categoryCreateSchema } from "@/lib/validation/catalogue";
import { createCategory, listCategories } from "@/services/category.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  await requireSuperAdmin();
  const result = await listCategories({ includeInactive: true });
  return ok(result.categories, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();

  const rawBody: unknown = await request.json();
  const input = categoryCreateSchema.parse(rawBody);
  const created = await createCategory(actor, input);
  return ok(created, 201, requestId);
});
