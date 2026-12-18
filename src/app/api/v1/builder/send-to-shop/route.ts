import { createHash } from "node:crypto";
import { AppError } from "@/lib/api/errors";
import { ok, withApiHandler } from "@/lib/api/response";
import { evaluateHardwareCompatibility } from "@/lib/compatibility";
import { generatePremiumBuildReportPdf } from "@/lib/pdf/build-report-pdf";
import {
  resolveReportLinkOrigin,
  sanitizeReportObjectKey,
  storeAndSignBuildReportPdf,
} from "@/lib/pdf/report-storage";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  sanitizeWizardPayload,
  wizardPdfReportRequestSchema,
} from "@/lib/validation/builder-wizard";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import {
  buildWhatsAppClickToChatUrl,
  buildWizardShopWhatsAppMessage,
  validateAndNormalizeShopWhatsApp,
} from "@/lib/whatsapp/message-builder";
import { resolveWizardReportComponents } from "@/services/builder-wizard.service";
import { getPublicShopBySlug } from "@/services/public-shop.service";

export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  await enforceDistributedRateLimit(
    getClientRateLimitKey(request, "builder-send-to-shop"),
    20,
    60_000,
    { failPolicy: "bounded-strict" },
  );

  const rawBody: unknown = sanitizeWizardPayload(await request.json());
  const input = wizardPdfReportRequestSchema.parse(rawBody);

  if (!input.shopSlug) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Please select an approved local shop before sending your build.",
      400,
    );
  }

  const [items, selectedShop] = await Promise.all([
    resolveWizardReportComponents(input.items, input.shopSlug),
    getPublicShopBySlug(input.shopSlug),
  ]);

  if (!selectedShop) {
    throw new AppError(
      "NOT_FOUND",
      "The selected shop is not currently active. Please choose another approved shop.",
      404,
    );
  }

  const waValidation = validateAndNormalizeShopWhatsApp(selectedShop.whatsappNumber);
  if (!waValidation.valid || !waValidation.waDigits) {
    throw new AppError(
      "BAD_REQUEST",
      waValidation.reason ?? "This shop has not published a verified WhatsApp number yet.",
      400,
    );
  }

  const compatibility = evaluateHardwareCompatibility(items);
  if (compatibility.errors.length > 0) {
    throw new AppError(
      "CONFLICT",
      compatibility.errors[0] ?? "Resolve hardware compatibility conflicts before sending.",
      400,
    );
  }

  const rawRef =
    input.referenceCode?.trim() || `BMR-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const normalizedRef = /^BMR-[A-Za-z0-9_-]{3,32}$/.test(rawRef)
    ? rawRef
    : `BMR-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  const pdfBytes = await generatePremiumBuildReportPdf({
    buildName: input.buildName,
    referenceCode: normalizedRef,
    purpose: input.purpose ?? null,
    purposeNotes: input.purposeNotes ?? null,
    customer: input.customer,
    selectedShop,
    items,
  });

  const digest = createHash("sha256").update(pdfBytes).digest("hex").slice(0, 8);
  const candidateKey = `${normalizedRef}-${digest}.pdf`;
  const objectKey = sanitizeReportObjectKey(candidateKey) ?? `${normalizedRef}.pdf`;
  const origin = resolveReportLinkOrigin(request);

  const pdfReportUrl = await storeAndSignBuildReportPdf({
    objectKey,
    pdfBytes,
    origin,
  });

  const whatsAppMessage = buildWizardShopWhatsAppMessage({
    referenceCode: normalizedRef,
    buildName: input.buildName,
    purpose: input.purpose ?? null,
    purposeNotes: input.purposeNotes ?? null,
    compatibilityOutcome: compatibility.overallOutcome,
    customer: input.customer,
    shopName: selectedShop.name,
    shopCity: selectedShop.city,
    pdfReportUrl,
    items: items.map((entry) => ({
      categoryName: entry.component.category.name,
      brand: entry.component.brand,
      modelName: entry.component.modelName,
      quantity: entry.quantity,
    })),
  });

  const whatsAppUrl = buildWhatsAppClickToChatUrl(waValidation.waDigits, whatsAppMessage);

  const payload = assertCustomerPricePrivacy({
    referenceCode: normalizedRef,
    fileName: `BuildMyRig-${normalizedRef}.pdf`,
    pdfReportUrl,
    shopName: selectedShop.name,
    shopCity: selectedShop.city,
    shopWhatsappDigits: waValidation.waDigits,
    whatsAppMessage,
    whatsAppUrl,
  });

  return ok(payload, 200, requestId);
});
