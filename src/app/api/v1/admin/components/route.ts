import { ok, withApiHandler } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  adminCatalogueFilterSchema,
  assertNoCommercialFields,
  componentUpsertSchema,
} from "@/lib/validation/catalogue";
import { createOrProposeComponent, listComponentsForAdmin } from "@/services/catalogue.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  await requireSuperAdmin();
  const url = new URL(request.url);
  const filter = adminCatalogueFilterSchema.parse({
    categoryId: url.searchParams.get("categoryId") || undefined,
    approvalStatus: url.searchParams.get("approvalStatus") ?? "ALL",
    brand: url.searchParams.get("brand") || undefined,
    q: url.searchParams.get("q") || undefined,
    incompleteOnly: url.searchParams.get("incompleteOnly") ?? "false",
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "20",
  });

  const result = await listComponentsForAdmin(filter);
  return ok(result, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const actor = await requireSuperAdmin();

  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  const input = componentUpsertSchema.parse(rawBody);

  const created = await createOrProposeComponent(actor, input, { isShopProposal: false });
  return ok(created, 201, requestId);
});
