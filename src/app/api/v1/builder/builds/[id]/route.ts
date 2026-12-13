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
import { uuidSchema } from "@/lib/validation/common";
import {
  deleteCustomerBuild,
  getCustomerBuildDetail,
  saveCustomerBuild,
} from "@/services/builder.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(params.id);
  const detail = await getCustomerBuildDetail(context, buildId);
  return ok(detail, 200, requestId);
});

export const PATCH = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(params.id);
  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientBuildSpoofFields(rawBody);

  const input = saveBuildRequestSchema.parse({
    ...(rawBody as Record<string, unknown>),
    buildId,
  });

  const { build, cookiePayload } = await saveCustomerBuild(context, input);
  const store = await cookies();
  store.set(SHOP_SELECTION_COOKIE, serializeShopSelectionCookie(cookiePayload), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SHOP_SELECTION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });

  return ok(build, 200, requestId);
});

export const DELETE = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  const buildId = uuidSchema.parse(params.id);
  const result = await deleteCustomerBuild(context, buildId);
  return ok(result, 200, requestId);
});
