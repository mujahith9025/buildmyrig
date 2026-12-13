import { cookies } from "next/headers";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  SHOP_SELECTION_COOKIE,
  SHOP_SELECTION_MAX_AGE_SECONDS,
  serializeShopSelectionCookie,
} from "@/lib/shop-selection";
import { componentSelectionValidationSchema } from "@/lib/validation/catalogue";
import { validateAndAttachComponentToBuild } from "@/services/shop-selection.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  enforceRateLimit(getClientRateLimitKey(request, "select-validate"), 60, 60_000);
  const rawBody: unknown = await request.json();
  const input = componentSelectionValidationSchema.parse(rawBody);

  const result = await validateAndAttachComponentToBuild(input);
  const store = await cookies();
  if (result.cookiePayload) {
    store.set(SHOP_SELECTION_COOKIE, serializeShopSelectionCookie(result.cookiePayload), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SHOP_SELECTION_MAX_AGE_SECONDS,
      secure: process.env.NODE_ENV === "production",
    });
  }

  return ok(
    {
      valid: result.valid,
      componentId: result.componentId,
      shopSlug: result.shopSlug,
      availabilityStatus: result.availabilityStatus,
      draftComponentIds: result.draftComponentIds,
    },
    200,
    requestId,
  );
});
