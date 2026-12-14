import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { bulkImportPayloadSchema } from "@/lib/validation/catalogue-bulk";
import { adminBulkImportComponents } from "@/services/catalogue.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();

  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "admin-catalogue-import", actor.userId),
    20,
    60_000,
    { failPolicy: "bounded-strict" },
  );

  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  const input = bulkImportPayloadSchema.parse(rawBody);

  const summary = await adminBulkImportComponents(actor, input);
  return ok(summary, 200, requestId);
});
