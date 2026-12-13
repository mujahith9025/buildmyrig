import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import { uploadCategoryImage } from "@/services/category.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const categoryId = uuidSchema.parse(params.id);

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new AppError("VALIDATION_ERROR", "Attach an image file under field 'file'.", 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const updated = await uploadCategoryImage(actor, categoryId, {
    declaredMime: file.type,
    bytes,
  });

  return ok(updated, 201, requestId);
});
