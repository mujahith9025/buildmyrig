import { cookies } from "next/headers";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  SHOP_SELECTION_COOKIE,
  SHOP_SELECTION_MAX_AGE_SECONDS,
  serializeShopSelectionCookie,
} from "@/lib/shop-selection";
import { assertNoClientBuildSpoofFields, builderDraftUpdateSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { updateBuilderDraftState } from "@/services/builder.service";

export const PUT = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  enforceRateLimit(getClientRateLimitKey(request, "builder-draft"), 60, 60_000);
  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const input = builderDraftUpdateSchema.parse(rawBody);
  const { workspace, cookiePayload } = await updateBuilderDraftState(input);

  const store = await cookies();
  store.set(SHOP_SELECTION_COOKIE, serializeShopSelectionCookie(cookiePayload), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SHOP_SELECTION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });

  return ok(workspace, 200, requestId);
});
