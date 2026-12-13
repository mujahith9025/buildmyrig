import { cookies } from "next/headers";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  SHOP_SELECTION_COOKIE,
  SHOP_SELECTION_MAX_AGE_SECONDS,
  serializeShopSelectionCookie,
} from "@/lib/shop-selection";
import { assertNoClientBuildSpoofFields, saveBuildRequestSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { listCustomerSavedBuilds, saveCustomerBuild } from "@/services/builder.service";

export const GET = withApiHandler(async (_request, { requestId }) => {
  const context = await requireRole(["CUSTOMER"]);
  const builds = await listCustomerSavedBuilds(context);
  return ok({ builds }, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const input = saveBuildRequestSchema.parse(rawBody);
  const { build, cookiePayload } = await saveCustomerBuild(context, input);

  const store = await cookies();
  store.set(SHOP_SELECTION_COOKIE, serializeShopSelectionCookie(cookiePayload), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SHOP_SELECTION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });

  return ok(build, 201, requestId);
});
