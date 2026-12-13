import { z } from "zod";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { logoutUser } from "@/services/auth.service";

const logoutSchema = z
  .object({
    scope: z.enum(["local", "global"]).default("local"),
  })
  .strip();

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);

  let scope: "local" | "global" = "local";
  try {
    const rawBody: unknown = await request.json();
    scope = logoutSchema.parse(rawBody).scope;
  } catch {
    // Allow empty POST body to default to local logout
  }

  await logoutUser(scope);
  return ok({ signedOut: true, scope }, 200, requestId);
});
