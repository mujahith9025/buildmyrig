import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { assertNoCommercialFields, componentUpsertSchema } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import { getComponentDetailForAdmin, updateMasterComponent } from "@/services/catalogue.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  await requireSuperAdmin();
  const componentId = uuidSchema.parse(params.id);
  const detail = await getComponentDetailForAdmin(componentId);
  return ok(detail, 200, requestId);
});

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();
  const componentId = uuidSchema.parse(params.id);

  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  const input = componentUpsertSchema.parse(rawBody);

  const updated = await updateMasterComponent(actor, componentId, input);
  return ok(updated, 200, requestId);
});
