import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const FORBIDDEN_KEYS = new Set([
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
]);

function assertNoCommercialKeys(value, path = "root") {
  if (Array.isArray(value)) {
    value.forEach((v, idx) => assertNoCommercialKeys(v, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      const snake = key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
      if (FORBIDDEN_KEYS.has(snake)) {
        throw new Error(`Forbidden commercial key detected at ${path}.${key}`);
      }
      assertNoCommercialKeys(nested, `${path}.${key}`);
    }
  }
}

async function main() {
  const targetEnv = process.env.SEED_TARGET_ENV || "staging";
  if (targetEnv === "production" && process.env.ALLOW_PRODUCTION_CATALOG_SEED !== "true") {
    throw new Error("Refusing to seed Production without ALLOW_PRODUCTION_CATALOG_SEED=true");
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  }

  const catalogPath = resolve(process.cwd(), "data/catalog/curated-master-catalog.json");
  const raw = JSON.parse(readFileSync(catalogPath, "utf8"));
  assertNoCommercialKeys(raw);

  const items = Array.isArray(raw.items) ? raw.items : [];
  if (items.length === 0) {
    throw new Error("Catalog JSON contains no items.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: categories, error: catErr } = await supabase
    .from("component_categories")
    .select("id, slug");
  if (catErr || !categories) {
    throw new Error(`Failed to fetch component_categories: ${catErr?.message}`);
  }
  const catMap = new Map(categories.map((c) => [c.slug, c.id]));

  const rows = items.map((item) => {
    const categoryId = catMap.get(item.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category slug '${item.categorySlug}' in target database.`);
    }
    return {
      category_id: categoryId,
      slug: item.slug,
      sku_code: item.skuCode,
      brand: item.brand,
      model_name: item.modelName,
      short_spec_summary: item.shortSpecSummary ?? null,
      description: item.description ?? null,
      warranty_text: item.warrantyText ?? null,
      socket: item.socket ?? null,
      ddr_generation: item.ddrGeneration ?? null,
      form_factor: item.formFactor ?? null,
      tdp_watts: item.tdpWatts ?? null,
      peak_watts: item.peakWatts ?? null,
      wattage_rating: item.wattageRating ?? null,
      has_igpu: item.hasIgpu ?? null,
      length_mm: item.lengthMm ?? null,
      height_mm: item.heightMm ?? null,
      specs: item.specs ?? {},
      approval_status: "APPROVED",
      rejection_reason: null,
      is_active: item.isActive ?? true,
      deleted_at: null,
    };
  });

  let synced = 0;
  for (let i = 0; i < rows.length; i += 50) {
    const chunk = rows.slice(i, i + 50);
    const { error } = await supabase
      .from("components")
      .upsert(chunk, { onConflict: "slug", ignoreDuplicates: false });
    if (error) {
      throw new Error(`Upsert failed at batch ${i}: ${error.message}`);
    }
    synced += chunk.length;
  }

  // Also ensure QA Staging Rig Hub carries 18 starter popular parts in staging when present
  if (targetEnv === "staging") {
    const { data: qaShop } = await supabase
      .from("shops")
      .select("id")
      .eq("slug", "qa-staging-rig-hub")
      .maybeSingle();
    if (qaShop) {
      const { data: sampleComps } = await supabase
        .from("components")
        .select("id")
        .eq("approval_status", "APPROVED")
        .eq("is_active", true)
        .limit(20);
      if (sampleComps && sampleComps.length > 0) {
        const links = sampleComps.map((c) => ({
          shop_id: qaShop.id,
          component_id: c.id,
          availability_status: "AVAILABLE",
          stock_status: "IN_STOCK",
          stock_quantity: 8,
          reserved_quantity: 0,
          min_stock_threshold: 2,
        }));
        await supabase
          .from("shop_components")
          .upsert(links, { onConflict: "shop_id,component_id", ignoreDuplicates: true });
      }
    }
  }

  console.log(`Synced ${synced} curated components cleanly to ${targetEnv}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
