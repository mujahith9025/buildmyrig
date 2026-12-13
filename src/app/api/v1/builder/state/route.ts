import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { uuidSchema } from "@/lib/validation/common";
import { hydrateBuilderWorkspace } from "@/services/builder.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const url = new URL(request.url);
  const requestedShopSlug = url.searchParams.get("shop")?.trim() || null;
  const rawBuildId = url.searchParams.get("buildId")?.trim() || null;
  const buildId = rawBuildId ? uuidSchema.parse(rawBuildId) : null;

  let context = null;
  try {
    context = await getAuthenticatedContext();
  } catch {
    context = null;
  }

  const workspace = await hydrateBuilderWorkspace(context, {
    requestedShopSlug,
    buildId,
  });

  return ok(workspace, 200, requestId);
});
