import { z } from "zod";
import {
  assertNoCommercialFields,
  componentUpsertSchema,
  SEEDED_CATEGORY_SLUGS,
  validateSpecsForCategory,
  assessCompatibilityReadiness,
} from "@/lib/validation/catalogue";

export const BULK_IMPORT_MAX_BATCH_SIZE = 400;
export const BULK_IMPORT_RECOMMENDED_CHUNK_SIZE = 250;

export const bulkImportItemSchema = componentUpsertSchema
  .omit({ categoryId: true })
  .extend({
    categorySlug: z.enum(SEEDED_CATEGORY_SLUGS),
  })
  .strip();

export const bulkImportPayloadSchema = z
  .object({
    onDuplicate: z.enum(["SKIP", "UPDATE"]).default("SKIP"),
    items: z
      .array(bulkImportItemSchema)
      .min(1, "Provide at least 1 component.")
      .max(BULK_IMPORT_MAX_BATCH_SIZE),
  })
  .strip();

export type BulkImportComponentItem = z.infer<typeof bulkImportItemSchema>;
export type BulkImportPayloadInput = z.infer<typeof bulkImportPayloadSchema>;

export function chunkBulkImportItems<T>(
  items: T[],
  chunkSize = BULK_IMPORT_RECOMMENDED_CHUNK_SIZE,
): T[][] {
  const safeSize = Math.max(1, Math.min(BULK_IMPORT_MAX_BATCH_SIZE, chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

const ARRAY_SPEC_FIELDS_BY_CATEGORY: Record<string, Set<string>> = {
  processor: new Set(["supportedRamTypes"]),
  motherboard: new Set(["supportedRamTypes", "expansionSlots"]),
  gpu: new Set(["powerConnectors"]),
  cabinet: new Set(["supportedMoboFormFactors", "supportedRadiatorSizesMm"]),
  "cpu-cooler": new Set(["supportedSockets"]),
  monitor: new Set(["connectivity"]),
};

function coerceSpecFieldValue(
  categorySlug: string | undefined,
  specKey: string,
  raw: string,
): unknown {
  const isArrayField =
    (categorySlug && ARRAY_SPEC_FIELDS_BY_CATEGORY[categorySlug]?.has(specKey)) ||
    raw.includes(";");
  if (isArrayField) {
    const parts = raw
      .split(/[;|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (specKey === "supportedRadiatorSizesMm") {
      return parts.map((p) => Number(p));
    }
    return parts;
  }
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}

function normalizeHeaderKey(header: string): string {
  const map: Record<string, string> = {
    category_slug: "categorySlug",
    sku_code: "skuCode",
    model_name: "modelName",
    short_spec_summary: "shortSpecSummary",
    warranty_text: "warrantyText",
    ddr_generation: "ddrGeneration",
    form_factor: "formFactor",
    tdp_watts: "tdpWatts",
    peak_watts: "peakWatts",
    wattage_rating: "wattageRating",
    has_igpu: "hasIgpu",
    length_mm: "lengthMm",
    height_mm: "heightMm",
    is_active: "isActive",
  };
  return map[header.trim()] ?? header.trim();
}

/**
 * Parses either a JSON array / `{ items: [...] }` feed or an RFC-4180 CSV spreadsheet
 * into candidate component objects ready for chunked bulk import API submission.
 */
export function parseBulkImportInput(rawText: string): {
  format: "json" | "csv";
  items: Array<Record<string, unknown>>;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Provide a non-empty JSON or CSV catalogue payload.");
  }

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    let rawParsed: unknown;
    try {
      rawParsed = JSON.parse(trimmed);
    } catch {
      throw new Error("Invalid JSON payload.");
    }
    const items = Array.isArray(rawParsed)
      ? rawParsed
      : rawParsed &&
          typeof rawParsed === "object" &&
          Array.isArray((rawParsed as { items?: unknown }).items)
        ? (rawParsed as { items: unknown[] }).items
        : null;

    if (!items || items.length === 0) {
      throw new Error("Provide a JSON array or object with a non-empty 'items' array.");
    }
    return { format: "json", items: items as Array<Record<string, unknown>> };
  }

  const csvRows = parseCsvRows(trimmed);
  if (csvRows.length < 2) {
    throw new Error("CSV must include a header row and at least one component row.");
  }

  const headers = csvRows[0]!.map(normalizeHeaderKey);
  const items: Array<Record<string, unknown>> = [];

  for (let r = 1; r < csvRows.length; r += 1) {
    const cells = csvRows[r]!;
    const item: Record<string, unknown> = {};
    const pendingSpecEntries: Array<[string, string]> = [];

    for (let c = 0; c < headers.length; c += 1) {
      const key = headers[c]!;
      const val = (cells[c] ?? "").trim();
      if (!val) continue;

      if (key === "specs") {
        try {
          const parsedSpecs = JSON.parse(val) as unknown;
          if (parsedSpecs && typeof parsedSpecs === "object" && !Array.isArray(parsedSpecs)) {
            item.specs = {
              ...((item.specs as Record<string, unknown> | undefined) ?? {}),
              ...parsedSpecs,
            };
          }
        } catch {
          throw new Error(`Invalid JSON inside 'specs' column on CSV row ${r + 1}.`);
        }
      } else if (key.startsWith("specs.")) {
        const specKey = key.slice("specs.".length);
        if (specKey) {
          pendingSpecEntries.push([specKey, val]);
        }
      } else if (key === "hasIgpu" || key === "isActive") {
        item[key] = val.toLowerCase() === "true" || val === "1";
      } else if (
        key === "tdpWatts" ||
        key === "peakWatts" ||
        key === "wattageRating" ||
        key === "lengthMm" ||
        key === "heightMm"
      ) {
        item[key] = Number(val);
      } else {
        item[key] = val;
      }
    }

    if (pendingSpecEntries.length > 0) {
      const catSlug = typeof item.categorySlug === "string" ? item.categorySlug : undefined;
      const specs = { ...((item.specs as Record<string, unknown> | undefined) ?? {}) };
      for (const [specKey, val] of pendingSpecEntries) {
        specs[specKey] = coerceSpecFieldValue(catSlug, specKey, val);
      }
      item.specs = specs;
    }
    items.push(item);
  }

  return { format: "csv", items };
}

export interface BulkImportValidationOutcome {
  item: BulkImportComponentItem;
  validatedSpecs: Record<string, unknown>;
  ready: boolean;
  missingAttributes: string[];
}

export function validateBulkComponentEntry(
  item: BulkImportComponentItem,
): BulkImportValidationOutcome {
  assertNoCommercialFields(item);
  const validatedSpecs = validateSpecsForCategory(item.categorySlug, item.specs ?? {});
  const readiness = assessCompatibilityReadiness(item.categorySlug, item, validatedSpecs);
  return {
    item,
    validatedSpecs,
    ready: readiness.ready,
    missingAttributes: readiness.missingAttributes,
  };
}
