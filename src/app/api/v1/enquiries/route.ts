import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import {
  assertNoClientEnquirySpoofFields,
  createEnquiryRequestSchema,
  customerEnquiryFilterSchema,
} from "@/lib/validation/enquiry";
import { createCustomerEnquiry, queryCustomerEnquiries } from "@/services/enquiry.service";

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireRole(["CUSTOMER"]);
  const { searchParams } = new URL(request.url);
  const filter = customerEnquiryFilterSchema.parse({
    q: searchParams.get("q") || undefined,
    status: searchParams.get("status") || undefined,
    shopId: searchParams.get("shopId") || undefined,
    dateFilter: searchParams.get("dateFilter") || undefined,
    sort: searchParams.get("sort") || undefined,
    page: searchParams.get("page") || undefined,
    pageSize: searchParams.get("pageSize") || undefined,
  });

  const result = await queryCustomerEnquiries(context, filter);
  return ok({ enquiries: result.items, ...result }, 200, requestId);
});

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);

  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "enquiry-submit", context.userId),
    20,
    60_000,
    { failPolicy: "bounded-strict" },
  );

  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientEnquirySpoofFields(rawBody);

  const input = createEnquiryRequestSchema.parse(rawBody);
  const result = await createCustomerEnquiry(context, input);
  return ok(result, result.idempotentReplay ? 200 : 201, requestId);
});
