import { cookies } from "next/headers";
import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { SHOP_SELECTION_COOKIE, parseShopSelectionCookie } from "@/lib/shop-selection";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import { getPublicComponentBySlug } from "@/services/catalogue.service";

export const GET = withApiHandler<{ slug: string }>(async (request, { requestId, params }) => {
  const slug = publicShopSlugSchema.parse(params.slug);
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const persisted = parseShopSelectionCookie(cookieStore.get(SHOP_SELECTION_COOKIE)?.value);
  const shopSlug = url.searchParams.get("shop")?.trim() || persisted?.shopSlug || undefined;

  const component = await getPublicComponentBySlug(slug, { shopSlug });

  if (!component) {
    throw new AppError("NOT_FOUND", "Component not found or not published.", 404);
  }

  return ok(component, 200, requestId);
});
