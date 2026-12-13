import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { prepareBuildSummaryRequestSchema } from "@/lib/validation/build-summary";
import { assertNoClientBuildSpoofFields } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import { saveRequirementsAndPrepareSnapshot } from "@/services/build-summary.service";

async function handlePrepareUpdate(
  request: Request,
  buildIdRaw: string,
  forcePrepareDefault: boolean,
) {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(buildIdRaw);
  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const bodyObj =
    rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};
  const parsed = prepareBuildSummaryRequestSchema.parse(
    forcePrepareDefault && bodyObj.prepareSnapshot === undefined
      ? { ...bodyObj, prepareSnapshot: true }
      : bodyObj,
  );

  return saveRequirementsAndPrepareSnapshot(context, buildId, parsed);
}

export const PUT = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  const result = await handlePrepareUpdate(request, params.id, false);
  return ok(result, 200, requestId);
});

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  const result = await handlePrepareUpdate(request, params.id, true);
  return ok(result, 200, requestId);
});
