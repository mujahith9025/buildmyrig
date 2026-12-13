import { cookies } from "next/headers";
import { ok, withApiHandler } from "@/lib/api/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  SHOP_SELECTION_COOKIE,
  SHOP_SELECTION_MAX_AGE_SECONDS,
  serializeShopSelectionCookie,
} from "@/lib/shop-selection";
import { shopDraftComponentsUpdateSchema, shopSelectionRequestSchema } from "@/lib/validation/shop";
import { getPersistedShopSelection, selectShopForBuild } from "@/services/shop-selection.service";

function applySelectionCookie(
  store: Awaited<ReturnType<typeof cookies>>,
  payload: NonNullable<Awaited<ReturnType<typeof selectShopForBuild>>["cookiePayload"]>,
) {
  store.set(SHOP_SELECTION_COOKIE, serializeShopSelectionCookie(payload), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SHOP_SELECTION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export const GET = withApiHandler(async (_request, { requestId }) => {
  const result = await getPersistedShopSelection();
  const store = await cookies();

  if (result.clearedReason === "SHOP_UNAVAILABLE") {
    store.delete(SHOP_SELECTION_COOKIE);
  } else if (result.cookiePayload && result.selectedShop) {
    applySelectionCookie(store, result.cookiePayload);
  }

  return ok(
    {
      configured: result.configured,
      selectedShop: result.selectedShop,
      clearedReason: result.clearedReason,
      revalidation: result.revalidation,
    },
    200,
    requestId,
  );
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const rawBody: unknown = await request.json();
  const input = shopSelectionRequestSchema.parse(rawBody);

  const result = await selectShopForBuild(input);
  const store = await cookies();
  if (result.cookiePayload) {
    applySelectionCookie(store, result.cookiePayload);
  }

  return ok(
    {
      selectedShop: result.selectedShop,
      switchedFromSlug: result.switchedFromSlug,
      revalidation: result.revalidation,
    },
    200,
    requestId,
  );
});

export const PATCH = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const rawBody: unknown = await request.json();
  const input = shopDraftComponentsUpdateSchema.parse(rawBody);

  const current = await getPersistedShopSelection();
  if (!current.selectedShop) {
    return ok({ selectedShop: null, revalidation: null }, 200, requestId);
  }

  const updated = await selectShopForBuild({
    shopSlug: current.selectedShop.slug,
    currentComponentIds: input.componentIds,
  });

  const store = await cookies();
  if (updated.cookiePayload) {
    applySelectionCookie(store, updated.cookiePayload);
  }

  return ok(
    {
      selectedShop: updated.selectedShop,
      revalidation: updated.revalidation,
    },
    200,
    requestId,
  );
});

export const DELETE = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const store = await cookies();
  store.delete(SHOP_SELECTION_COOKIE);

  return ok({ cleared: true }, 200, requestId);
});
