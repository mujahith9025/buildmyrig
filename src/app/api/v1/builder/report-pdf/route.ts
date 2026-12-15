import { fail } from "@/lib/api/response";
import { generatePremiumBuildReportPdf } from "@/lib/pdf/build-report-pdf";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  sanitizeWizardPayload,
  wizardPdfReportRequestSchema,
} from "@/lib/validation/builder-wizard";
import { resolveWizardReportComponents } from "@/services/builder-wizard.service";
import { getPublicShopBySlug } from "@/services/public-shop.service";

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  try {
    assertSameOrigin(request);
    await enforceDistributedRateLimit(
      getClientRateLimitKey(request, "builder-report-pdf"),
      30,
      60_000,
      { failPolicy: "bounded-strict" },
    );

    const rawBody: unknown = sanitizeWizardPayload(await request.json());
    const input = wizardPdfReportRequestSchema.parse(rawBody);

    const [items, selectedShop] = await Promise.all([
      resolveWizardReportComponents(input.items, input.shopSlug),
      input.shopSlug ? getPublicShopBySlug(input.shopSlug) : Promise.resolve(null),
    ]);

    const referenceCode =
      input.referenceCode?.trim() || `BMR-${Date.now().toString(36).toUpperCase().slice(-6)}`;

    const pdfBytes = await generatePremiumBuildReportPdf({
      buildName: input.buildName,
      referenceCode,
      purpose: input.purpose ?? null,
      purposeNotes: input.purposeNotes ?? null,
      customer: input.customer,
      selectedShop,
      items,
    });

    const safeSlug =
      input.buildName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "custom-pc";

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="BuildMyRig-${safeSlug}-${referenceCode}.pdf"`,
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    return fail(error, requestId);
  }
}
