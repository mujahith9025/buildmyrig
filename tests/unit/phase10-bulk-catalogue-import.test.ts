import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { assertNoCommercialFields, SEEDED_CATEGORY_SLUGS } from "@/lib/validation/catalogue";
import {
  BULK_IMPORT_MAX_BATCH_SIZE,
  bulkImportPayloadSchema,
  chunkBulkImportItems,
  parseBulkImportInput,
  validateBulkComponentEntry,
} from "@/lib/validation/catalogue-bulk";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { adminBulkImportComponents } from "@/services/catalogue.service";
import type { Database } from "@/types/database.types";

const ADMIN_ACTOR: AuthenticatedContext = {
  userId: "33333333-3333-4333-8333-333333333301",
  email: "qa.admin.staging@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "QA Super Admin",
  shopId: null,
  shopApprovalStatus: null,
};

function createCatalogueMockSupabase(): {
  client: SupabaseClient<Database>;
  components: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
} {
  const categories = SEEDED_CATEGORY_SLUGS.map((slug, idx) => ({
    id: `cat-0000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
    slug,
    is_active: true,
  }));
  const components: Array<Record<string, unknown>> = [];
  const auditLogs: Array<Record<string, unknown>> = [];
  let seq = 1;

  const client = {
    from(table: string) {
      let op: "select" | "insert" | "update" = "select";
      let payload: unknown = null;
      const filters: Array<(row: Record<string, unknown>) => boolean> = [];

      const execute = async () => {
        if (table === "component_categories") {
          return { data: categories.filter((r) => filters.every((f) => f(r))), error: null };
        }
        if (table === "audit_logs") {
          if (op === "insert" && payload) {
            const arr = Array.isArray(payload) ? payload : [payload];
            auditLogs.push(...(arr as Array<Record<string, unknown>>));
            return { data: arr, error: null };
          }
          return { data: auditLogs, error: null };
        }
        if (table === "components") {
          if (op === "insert" && payload) {
            const arr = (Array.isArray(payload) ? payload : [payload]).map((item) => {
              const row = {
                id: `comp-0000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
                ...(item as Record<string, unknown>),
              };
              components.push(row);
              return row;
            });
            return { data: arr, error: null };
          }
          if (op === "update" && payload) {
            const updated: Array<Record<string, unknown>> = [];
            for (const row of components) {
              if (filters.every((f) => f(row))) {
                Object.assign(row, payload as Record<string, unknown>);
                updated.push(row);
              }
            }
            return { data: updated, error: null };
          }
          return { data: components.filter((r) => filters.every((f) => f(r))), error: null };
        }
        return { data: [], error: null };
      };

      const chain: Record<string, unknown> = {
        select: () => chain,
        insert: (data: unknown) => {
          op = "insert";
          payload = data;
          return chain;
        },
        update: (data: unknown) => {
          op = "update";
          payload = data;
          return chain;
        },
        eq: (col: string, val: unknown) => {
          filters.push((row) => row[col] === val);
          return chain;
        },
        in: (col: string, vals: unknown[]) => {
          filters.push((row) => vals.includes(row[col]));
          return chain;
        },
        then: (resolveFn: (v: unknown) => unknown, rejectFn: (e: unknown) => unknown) =>
          execute().then(resolveFn, rejectFn),
      };
      return chain;
    },
  } as unknown as SupabaseClient<Database>;

  return { client, components, auditLogs };
}

describe("Phase 10 Bulk Curated Hardware Catalogue Import", () => {
  it("validates 100% of data/catalog/curated-master-catalog.json across all 19 categories with zero commercial price leaks", () => {
    const rawJson = JSON.parse(
      readFileSync(resolve(process.cwd(), "data/catalog/curated-master-catalog.json"), "utf8"),
    ) as { items: unknown[] };

    expect(findForbiddenCommercialKeys(rawJson)).toEqual([]);
    expect(rawJson.items.length).toBeGreaterThanOrEqual(1500);

    const batches = chunkBulkImportItems(rawJson.items, BULK_IMPORT_MAX_BATCH_SIZE);
    const seenSlugs = new Set<string>();
    const seenSkus = new Set<string>();
    const seenCategories = new Set<string>();

    for (const batch of batches) {
      const parsed = bulkImportPayloadSchema.parse({ onDuplicate: "SKIP", items: batch });
      for (const item of parsed.items) {
        expect(seenSlugs.has(item.slug)).toBe(false);
        expect(seenSkus.has(item.skuCode)).toBe(false);
        seenSlugs.add(item.slug);
        seenSkus.add(item.skuCode);
        seenCategories.add(item.categorySlug);

        const outcome = validateBulkComponentEntry(item);
        expect(outcome.ready, `${item.slug} missing: ${outcome.missingAttributes.join(",")}`).toBe(
          true,
        );
      }
    }

    for (const slug of SEEDED_CATEGORY_SLUGS) {
      expect(seenCategories.has(slug), `Missing seeded category ${slug}`).toBe(true);
    }
  });

  it("parses JSON and CSV bulk payloads cleanly and enforces chunk batching", () => {
    const csv = [
      "categorySlug,slug,skuCode,brand,modelName,socket,ddrGeneration,tdpWatts,hasIgpu,specs.cores,specs.threads,specs.supportedRamTypes",
      "processor,amd-ryzen-5-7600,CPU-TEST-7600,AMD,Ryzen 5 7600,AM5,DDR5,65,true,6,12,DDR5",
    ].join("\n");
    const parsedCsv = parseBulkImportInput(csv);
    expect(parsedCsv.format).toBe("csv");
    expect(parsedCsv.items).toHaveLength(1);
    const validated = bulkImportPayloadSchema.parse({
      onDuplicate: "SKIP",
      items: parsedCsv.items,
    });
    expect(validateBulkComponentEntry(validated.items[0]!).ready).toBe(true);

    const chunked = chunkBulkImportItems(new Array(600).fill(validated.items[0]), 250);
    expect(chunked.map((c) => c.length)).toEqual([250, 250, 100]);
  });

  it("rejects any commercial pricing keys in bulk import payloads", () => {
    expect(() =>
      assertNoCommercialFields({
        items: [{ categorySlug: "processor", price: 29999 }],
      }),
    ).toThrow(/commercial pricing/i);
  });

  it("handles bulk insert, SKIP duplicate, and UPDATE duplicate idempotently with audit logging", async () => {
    const { client, components, auditLogs } = createCatalogueMockSupabase();
    const rawJson = JSON.parse(
      readFileSync(resolve(process.cwd(), "data/catalog/curated-master-catalog.json"), "utf8"),
    ) as { items: unknown[] };

    const sample = rawJson.items.slice(0, 6);
    const firstBatch = bulkImportPayloadSchema.parse({ onDuplicate: "SKIP", items: sample });
    const res1 = await adminBulkImportComponents(ADMIN_ACTOR, firstBatch, { adminClient: client });
    expect(res1.createdCount).toBe(6);
    expect(res1.failedCount).toBe(0);
    expect(components).toHaveLength(6);
    expect(auditLogs).toHaveLength(1);

    const resSkip = await adminBulkImportComponents(ADMIN_ACTOR, firstBatch, {
      adminClient: client,
    });
    expect(resSkip.createdCount).toBe(0);
    expect(resSkip.skippedCount).toBe(6);

    const updateBatch = bulkImportPayloadSchema.parse({ onDuplicate: "UPDATE", items: sample });
    const resUpdate = await adminBulkImportComponents(ADMIN_ACTOR, updateBatch, {
      adminClient: client,
    });
    expect(resUpdate.updatedCount).toBe(6);
    expect(resUpdate.failedCount).toBe(0);
  });
});
