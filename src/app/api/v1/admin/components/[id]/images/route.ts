import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/lib/validation/common";
import {
  removeComponentImage,
  setPrimaryComponentImage,
  uploadComponentImage,
} from "@/services/catalogue.service";

const imageRefSchema = z.object({ imageId: uuidSchema }).strip();

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const componentId = uuidSchema.parse(params.id);

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new AppError("VALIDATION_ERROR", "Attach an image file under field 'file'.", 400);
  }

  const altText = formData.get("altText")?.toString();
  const isPrimary = formData.get("isPrimary")?.toString() === "true";
  const bytes = new Uint8Array(await file.arrayBuffer());

  const images = await uploadComponentImage(actor, componentId, {
    declaredMime: file.type,
    bytes,
    altText,
    isPrimary,
  });

  return ok(images, 201, requestId);
});

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const componentId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const { imageId } = imageRefSchema.parse(rawBody);
  const images = await setPrimaryComponentImage(actor, componentId, imageId);
  return ok(images, 200, requestId);
});

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const componentId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  const { imageId } = imageRefSchema.parse(rawBody);
  const images = await removeComponentImage(actor, componentId, imageId);
  return ok(images, 200, requestId);
});
