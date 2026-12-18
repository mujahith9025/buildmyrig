import { PC_BUILD_PURPOSE_LABELS, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { normalizePhoneNumber } from "@/lib/validation/auth";
import {
  PURCHASE_TIMEFRAME_LABELS,
  type BuildCustomerRequirements,
  type PreparedEnquirySnapshot,
  type PurchaseTimeframe,
} from "@/lib/validation/build-summary";
import type { CompatibilityStatus } from "@/types/database.types";

export interface ValidatedWhatsAppNumber {
  valid: boolean;
  e164: string | null;
  waDigits: string | null;
  reason: string | null;
}

export interface GeneratedWhatsAppMessageResult {
  message: string;
  isCompact: boolean;
  charCount: number;
  encodedLength: number;
}

export interface EnquiryWhatsAppSource {
  enquiryNo: string;
  buildName: string;
  compatibilityStatus: CompatibilityStatus;
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
  shopPublicDetails: {
    name: string;
  };
  customerContactSnapshot: {
    fullName: string;
    phone: string;
    email: string;
    city: string | null;
    pincode: string | null;
  };
  customerRequirements: BuildCustomerRequirements;
  configurationSnapshot: PreparedEnquirySnapshot;
  items: Array<{
    categoryName: string;
    brand: string;
    modelName: string;
    quantity: number;
    specsSnapshot: Record<string, unknown>;
  }>;
}

const DEFAULT_MAX_WHATSAPP_CHARS = 1800;

/**
 * Validates and normalizes a shop's public WhatsApp number without fabricating missing digits.
 */
export function validateAndNormalizeShopWhatsApp(
  rawNumber: string | null | undefined,
): ValidatedWhatsAppNumber {
  if (!rawNumber || !rawNumber.trim()) {
    return {
      valid: false,
      e164: null,
      waDigits: null,
      reason: "Selected shop has not configured a public WhatsApp number.",
    };
  }

  const normalized = normalizePhoneNumber(rawNumber.trim());
  if (!/^\+[1-9]\d{9,14}$/.test(normalized)) {
    return {
      valid: false,
      e164: null,
      waDigits: null,
      reason: "Shop WhatsApp number is not in a valid international E.164 format.",
    };
  }

  const waDigits = normalized.slice(1);
  if (
    /^(\d)\1+$/.test(waDigits) ||
    /^(\d)\1{9}$/.test(waDigits.slice(-10)) ||
    waDigits.endsWith("00000000")
  ) {
    return {
      valid: false,
      e164: null,
      waDigits: null,
      reason: "Shop WhatsApp number appears to be an invalid placeholder.",
    };
  }

  return {
    valid: true,
    e164: normalized,
    waDigits,
    reason: null,
  };
}

export function sanitizeWhatsAppText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function summarizeTopSpecs(specs: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof specs.architecture === "string" && specs.architecture) parts.push(specs.architecture);
  if (typeof specs.chipset === "string" && specs.chipset) parts.push(specs.chipset);
  if (typeof specs.capacityGb === "number") parts.push(`${specs.capacityGb}GB`);
  if (typeof specs.totalCapacityGb === "number") parts.push(`${specs.totalCapacityGb}GB`);
  if (typeof specs.frequencyMhz === "number") parts.push(`${specs.frequencyMhz}MHz`);
  if (typeof specs.vramGb === "number") parts.push(`${specs.vramGb}GB VRAM`);
  if (typeof specs.interface === "string" && specs.interface) parts.push(specs.interface);
  if (typeof specs.efficiencyRating === "string" && specs.efficiencyRating) {
    parts.push(specs.efficiencyRating);
  }
  return parts.slice(0, 2).join(", ");
}

function formatCompatibilityLabel(status: CompatibilityStatus): string {
  switch (status) {
    case "COMPATIBLE":
      return "Compatible (Verified checks passed)";
    case "INCOMPATIBLE":
      return "Compatibility Conflicts Found (Shop attention required)";
    case "COMPATIBLE_WITH_WARNINGS":
    default:
      return "Needs Shop Review / Advisories";
  }
}

function renderMessageLines(
  enquiry: EnquiryWhatsAppSource,
  shopGreeting: string | null | undefined,
  compact: boolean,
): string {
  const lines: string[] = [];
  const shopName = sanitizeWhatsAppText(enquiry.shopPublicDetails.name) || "BuildMyRig Shop";
  const greeting = sanitizeWhatsAppText(shopGreeting);

  // 1. Introduction
  lines.push(`*BuildMyRig Custom PC Enquiry*`);
  lines.push(`Enquiry Ref: *${enquiry.enquiryNo}*`);
  lines.push(`Hello ${shopName} Team,`);
  lines.push(
    greeting ||
      "I created a custom PC build configuration on BuildMyRig and would like to enquire about availability and guidance.",
  );
  lines.push("");

  // 2. Customer Details (strictly customer-safe contact info)
  const customerName = sanitizeWhatsAppText(enquiry.customerContactSnapshot.fullName);
  const customerPhone = sanitizeWhatsAppText(enquiry.customerContactSnapshot.phone);
  const locationParts = [
    sanitizeWhatsAppText(enquiry.customerContactSnapshot.city),
    sanitizeWhatsAppText(enquiry.customerContactSnapshot.pincode),
  ].filter(Boolean);

  lines.push(`*Customer Details*`);
  if (customerName) lines.push(`Name: ${customerName}`);
  if (customerPhone) lines.push(`Phone: ${customerPhone}`);
  if (locationParts.length > 0) lines.push(`Location: ${locationParts.join(" - ")}`);
  lines.push("");

  // 3. Build Information & Components
  const rawPurpose = enquiry.configurationSnapshot?.purpose;
  const purposeLabel =
    rawPurpose && rawPurpose in PC_BUILD_PURPOSE_LABELS
      ? PC_BUILD_PURPOSE_LABELS[rawPurpose as PcBuildPurpose]
      : null;

  lines.push(`*PC Build: ${sanitizeWhatsAppText(enquiry.buildName)}*`);
  if (purposeLabel) lines.push(`Purpose: ${purposeLabel}`);

  for (const item of enquiry.items) {
    const baseLine = `- ${item.categoryName}: ${sanitizeWhatsAppText(item.brand)} ${sanitizeWhatsAppText(item.modelName)} (x${item.quantity})`;
    if (compact) {
      lines.push(baseLine);
    } else {
      const specSnippet = summarizeTopSpecs(item.specsSnapshot ?? {});
      lines.push(specSnippet ? `${baseLine} [${specSnippet}]` : baseLine);
    }
  }
  lines.push("");

  // 4. Compatibility & PSU Recommendation
  lines.push(`*Compatibility & Power Summary*`);
  lines.push(`Compatibility: ${formatCompatibilityLabel(enquiry.compatibilityStatus)}`);
  lines.push(
    `Estimated Load: ~${enquiry.estimatedLoadWatts}W | Recommended PSU: ${enquiry.recommendedPsuWatts}W+`,
  );

  const missingGaps = enquiry.configurationSnapshot?.compatibility?.missingSpecGaps ?? [];
  const needsReviewCount = enquiry.configurationSnapshot?.compatibility?.needsReviewCount ?? 0;
  if (needsReviewCount > 0 || missingGaps.length > 0) {
    lines.push(
      `Manual Review Notes: ${needsReviewCount} item(s) flagged for technician verification.`,
    );
    if (!compact && missingGaps.length > 0) {
      lines.push(`Specs to Confirm: ${missingGaps.slice(0, 2).join("; ")}`);
    }
  }
  lines.push("");

  // 5. Customer Requirements (include only populated optional fields)
  const req = enquiry.customerRequirements ?? {};
  const reqLines: string[] = [];
  const capText = (val: string | null | undefined) => {
    const clean = sanitizeWhatsAppText(val);
    if (!clean) return "";
    return compact && clean.length > 90 ? `${clean.slice(0, 87)}...` : clean;
  };

  if (req.intendedUsage) reqLines.push(`Usage: ${capText(req.intendedUsage)}`);
  if (req.gamingRequirements) reqLines.push(`Gaming: ${capText(req.gamingRequirements)}`);
  if (req.preferredSoftware) reqLines.push(`Software: ${capText(req.preferredSoftware)}`);
  if (req.workloadRequirements && !compact) {
    reqLines.push(`Workload: ${capText(req.workloadRequirements)}`);
  }
  if (req.targetPerformance) reqLines.push(`Target Performance: ${capText(req.targetPerformance)}`);
  if (req.monitorPreferences && !compact) {
    reqLines.push(`Display: ${capText(req.monitorPreferences)}`);
  }
  if (req.specialRequirements) {
    reqLines.push(`Special Requests: ${capText(req.specialRequirements)}`);
  }
  if (req.expectedPurchaseTimeframe && req.expectedPurchaseTimeframe in PURCHASE_TIMEFRAME_LABELS) {
    reqLines.push(
      `Timeline: ${PURCHASE_TIMEFRAME_LABELS[req.expectedPurchaseTimeframe as PurchaseTimeframe]}`,
    );
  }
  if (req.additionalNotes) reqLines.push(`Notes: ${capText(req.additionalNotes)}`);

  if (reqLines.length > 0) {
    lines.push(`*Requirements*`);
    lines.push(...reqLines);
    lines.push("");
  }

  // 6. Closing (no pricing requests or commercial totals emitted)
  lines.push(
    `Kindly review this configuration (${enquiry.enquiryNo}), confirm component availability with your team, and reach out to me on this number.`,
  );

  return lines.join("\n");
}

/**
 * Generates a formatted, sanitized WhatsApp enquiry message strictly from the persisted enquiry snapshot.
 * Switches cleanly to compact mode if needed to keep Click-to-Chat URLs well under browser limits without dropping parts.
 */
export function generateEnquiryWhatsAppMessage(
  enquiry: EnquiryWhatsAppSource,
  shopGreeting?: string | null,
  options: { maxChars?: number } = {},
): GeneratedWhatsAppMessageResult {
  const maxChars = options.maxChars ?? DEFAULT_MAX_WHATSAPP_CHARS;

  let message = renderMessageLines(enquiry, shopGreeting, false);
  let isCompact = false;

  if (message.length > maxChars) {
    isCompact = true;
    message = renderMessageLines(enquiry, shopGreeting, true);
  }

  return {
    message,
    isCompact,
    charCount: message.length,
    encodedLength: encodeURIComponent(message).length,
  };
}

/**
 * Builds the official cross-platform WhatsApp Click-to-Chat URL.
 */
export function buildWhatsAppClickToChatUrl(waDigits: string, message: string): string {
  const digits = waDigits.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface WizardShopWhatsAppInput {
  referenceCode: string;
  buildName: string;
  purpose: PcBuildPurpose | null;
  purposeNotes?: string | null;
  compatibilityOutcome: string;
  customer: {
    fullName: string;
    phone: string;
    email: string;
    location?: string | null;
  };
  shopName: string;
  shopCity?: string | null;
  pdfReportUrl?: string | null;
  items: Array<{
    categoryName: string;
    brand: string;
    modelName: string;
    quantity: number;
  }>;
}

/**
 * Formats the Build Now WhatsApp handoff message sent directly to the selected shop owner,
 * embedding the hosted branded PDF report link when available without exposing any commercial prices.
 */
export function buildWizardShopWhatsAppMessage(input: WizardShopWhatsAppInput): string {
  const purposeLabel = input.purpose ? PC_BUILD_PURPOSE_LABELS[input.purpose] : "Custom PC";
  const cleanShopName = sanitizeWhatsAppText(input.shopName) || "BuildMyRig Shop";
  const cleanShopCity = sanitizeWhatsAppText(input.shopCity);
  const cleanNotes = sanitizeWhatsAppText(input.purposeNotes);

  const componentLines = input.items.map(
    (item, idx) =>
      `${idx + 1}. [${sanitizeWhatsAppText(item.categoryName)}] ${sanitizeWhatsAppText(item.brand)} ${sanitizeWhatsAppText(item.modelName)} x${item.quantity}`,
  );

  const lines: string[] = [
    `*BUILDMYRIG CUSTOM PC ENQUIRY*`,
    `Ref: ${sanitizeWhatsAppText(input.referenceCode)}`,
    `Build: ${sanitizeWhatsAppText(input.buildName) || "Custom PC Configuration"}`,
    `Purpose: ${purposeLabel}`,
    ...(input.pdfReportUrl ? ["", `*Branded PDF Report:* ${input.pdfReportUrl}`] : []),
    "",
    `*Customer Details*`,
    `Name: ${sanitizeWhatsAppText(input.customer.fullName) || "-"}`,
    `Phone: ${sanitizeWhatsAppText(input.customer.phone) || "-"}`,
    `Email: ${sanitizeWhatsAppText(input.customer.email) || "-"}`,
    ...(input.customer.location ? [`City: ${sanitizeWhatsAppText(input.customer.location)}`] : []),
    `Selected Shop: ${cleanShopName}${cleanShopCity ? ` (${cleanShopCity})` : ""}`,
    "",
    `*Selected Components (${input.items.length})*`,
    ...componentLines,
    "",
    `Compatibility: ${sanitizeWhatsAppText(input.compatibilityOutcome)}`,
    ...(cleanNotes ? [`Notes: ${cleanNotes}`] : []),
    "",
    input.pdfReportUrl
      ? `Please open the PDF report link above to review my full specification and share availability & quotation.`
      : `Please review this specification and share availability & quotation details.`,
  ];

  return lines.join("\n");
}
