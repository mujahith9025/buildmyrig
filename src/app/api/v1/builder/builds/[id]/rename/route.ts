import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { assertNoClientBuildSpoofFields, renameBuildRequestSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import { renameCustomerBuild } from "@/services/builder.service";

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(params.id);
  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const input = renameBuildRequestSchema.parse(rawBody);
  const updated = await renameCustomerBuild(context, buildId, input.name);
  return ok(updated, 200, requestId);
});
