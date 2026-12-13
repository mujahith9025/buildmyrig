import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uploadShopMediaAsset } from "@/services/shop-storage.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireShopPermission("SHOP_STORAGE_UPLOAD");

  const formData = await request.formData();
  const assetType = String(formData.get("assetType") ?? "");
  const file = formData.get("file");

  if (!(file instanceof File)) {
    throw new AppError("VALIDATION_ERROR", "Attach an image file under field 'file'.", 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const uploaded = await uploadShopMediaAsset(context, {
    assetType,
    declaredMime: file.type,
    bytes,
  });

  return ok(uploaded, 201, requestId);
});
