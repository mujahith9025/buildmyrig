import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  assertNoClientBuildSpoofFields,
  duplicateBuildRequestSchema,
} from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import { duplicateCustomerBuild } from "@/services/builder.service";

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(params.id);

  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {
    rawBody = {};
  }
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const input = duplicateBuildRequestSchema.parse(rawBody);
  const createdCopy = await duplicateCustomerBuild(context, buildId, input.name);
  return ok(createdCopy, 201, requestId);
});
