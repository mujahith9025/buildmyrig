import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { assertNoPrivilegedKeys, profileUpdateSchema } from "@/lib/validation/auth";
import { getUserProfile, updateUserProfile } from "@/services/profile.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await getAuthenticatedContext();
  const profile = await getUserProfile(context.userId);
  return ok(profile, 200, requestId);
});

export const PATCH = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await getAuthenticatedContext();

  const rawBody: unknown = await request.json();
  assertNoPrivilegedKeys(rawBody);

  const input = profileUpdateSchema.parse(rawBody);
  const updated = await updateUserProfile(context.userId, input);
  return ok(updated, 200, requestId);
});
