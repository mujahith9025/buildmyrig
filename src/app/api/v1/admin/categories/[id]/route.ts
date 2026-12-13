import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { categoryUpdateSchema } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import { deleteOrDeactivateCategory, updateCategory } from "@/services/category.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const categoryId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const input = categoryUpdateSchema.parse(rawBody);
  const updated = await updateCategory(actor, categoryId, input);
  return ok(updated, 200, requestId);
});

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const categoryId = uuidSchema.parse(params.id);

  const result = await deleteOrDeactivateCategory(actor, categoryId);
  return ok(result, 200, requestId);
});
