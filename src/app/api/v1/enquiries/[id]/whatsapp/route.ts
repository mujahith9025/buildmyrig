import { ok, withApiHandler } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/guards";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import {
  assertNoClientWhatsAppSpoofFields,
  whatsappActionRequestSchema,
} from "@/lib/validation/whatsapp";
import { getEnquiryWhatsAppHandoff, recordEnquiryWhatsAppEvent } from "@/services/whatsapp.service";

export const GET = withApiHandler<{ id: string }>(async (_request, { requestId, params }) => {
  const context = await requireRole(["CUSTOMER"]);
  const handoff = await getEnquiryWhatsAppHandoff(context, params.id);
  return ok(handoff, 200, requestId);
});

export const POST = withApiHandler<{ id: string }>(async (request, { requestId, params }) => {
  assertSameOrigin(request);
  const context = await requireRole(["CUSTOMER"]);
  enforceRateLimit(getClientRateLimitKey(request, "whatsapp-handoff", context.userId), 30, 60_000);

  const rawBody: unknown = await request.json();
  assertNoCommercialFields(rawBody);
  assertNoClientWhatsAppSpoofFields(rawBody);

  const input = whatsappActionRequestSchema.parse(rawBody);
  const result = await recordEnquiryWhatsAppEvent(context, params.id, input);
  return ok(result, 200, requestId);
});
