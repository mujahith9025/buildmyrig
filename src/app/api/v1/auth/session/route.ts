import { ok, withApiHandler } from "@/lib/api/response";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/env";

export const GET = withApiHandler(async (_request, { requestId }) => {
  if (!isSupabaseConfigured()) {
    return ok(
      {
        authenticated: false,
        supabaseConfigured: false,
        user: null,
      },
      200,
      requestId,
    );
  }

  try {
    const context = await getAuthenticatedContext();
    return ok(
      {
        authenticated: true,
        supabaseConfigured: true,
        user: context,
      },
      200,
      requestId,
    );
  } catch {
    return ok(
      {
        authenticated: false,
        supabaseConfigured: true,
        user: null,
      },
      200,
      requestId,
    );
  }
});
