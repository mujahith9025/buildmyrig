import { AppError } from "@/lib/api/errors";

/**
 * Commercial fields that must never appear in customer-facing payloads, DTOs, or build snapshots.
 */
const FORBIDDEN_COMMERCIAL_KEYS = new Set([
  "price",
  "unit_price",
  "cost_price",
  "purchase_price",
  "purchase_price_paise",
  "selling_price",
  "internal_selling_price_paise",
  "mrp",
  "profit_margin",
  "margin",
  "target_margin_bps",
  "discount",
  "quotation",
  "quote_amount",
  "internal_quote_ref",
  "total_price",
  "build_total",
  "subtotal",
  "tax_amount",
]);

function normalizeKey(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/**
 * Recursively scans a candidate customer response or input payload for commercial pricing keys.
 */
export function findForbiddenCommercialKeys(value: unknown, path = "root"): string[] {
  const findings: string[] = [];

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      findings.push(...findForbiddenCommercialKeys(item, `${path}[${index}]`));
    });
    return findings;
  }

  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const normalized = normalizeKey(key);
      const nextPath = `${path}.${key}`;
      if (FORBIDDEN_COMMERCIAL_KEYS.has(normalized)) {
        findings.push(nextPath);
      }
      findings.push(...findForbiddenCommercialKeys(nested, nextPath));
    }
  }

  return findings;
}

/**
 * Throws a COMMERCIAL_PRIVACY_VIOLATION AppError if any restricted pricing key exists in a customer DTO.
 */
export function assertCustomerPricePrivacy<T>(payload: T): T {
  const violations = findForbiddenCommercialKeys(payload);
  if (violations.length > 0) {
    throw new AppError(
      "COMMERCIAL_PRIVACY_VIOLATION",
      "Customer payload attempted to expose restricted commercial pricing data.",
      500,
      { blockedPaths: violations },
    );
  }
  return payload;
}
