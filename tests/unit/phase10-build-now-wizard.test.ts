import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { BuilderSelectedSlotItem } from "@/lib/builder/compatibility";
import { getBrandVisualProfile, normalizeBrandDisplayName } from "@/lib/catalogue/brand-registry";
import { generatePremiumBuildReportPdf } from "@/lib/pdf/build-report-pdf";
import { evaluateStepBrandAndTopPicks } from "@/lib/recommendations/engine";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import type { PublicComponentDto } from "@/services/catalogue.service";

function makeComponent(overrides: Partial<PublicComponentDto>): PublicComponentDto {
  return {
    id: overrides.id ?? "11111111-1111-4111-8111-111111111111",
    slug: overrides.slug ?? "sample-part",
    skuCode: overrides.skuCode ?? "SKU-1",
    brand: overrides.brand ?? "AMD",
    modelName: overrides.modelName ?? "Ryzen 7 7800X3D",
    shortSpecSummary: overrides.shortSpecSummary ?? "8 Cores / AM5",
    description: overrides.description ?? "Sample component",
    warrantyText: "3 Years",
    category: overrides.category ?? { id: "cat-cpu", slug: "processor", name: "Processor" },
    socket: overrides.socket ?? "AM5",
    ddrGeneration: overrides.ddrGeneration ?? "DDR5",
    formFactor: overrides.formFactor ?? null,
    tdpWatts: overrides.tdpWatts ?? 120,
    peakWatts: overrides.peakWatts ?? 162,
    wattageRating: overrides.wattageRating ?? null,
    hasIgpu: overrides.hasIgpu ?? true,
    lengthMm: overrides.lengthMm ?? null,
    heightMm: overrides.heightMm ?? null,
    specs: overrides.specs ?? {
      cores: 8,
      threads: 16,
      boostClockGhz: 5.0,
      supportedRamTypes: ["DDR5"],
    },
    compatibilityReadiness: { ready: true, missingAttributes: [] },
    primaryImageUrl: null,
    images: [],
  };
}

describe("Build Now Brand Visuals, Top-3 Step Recommendations & Branded PDF", () => {
  it("resolves visual brand crests and accents for 100% of curated catalog brands", () => {
    const rawCatalog = JSON.parse(
      readFileSync(resolve(process.cwd(), "data/catalog/curated-master-catalog.json"), "utf8"),
    ) as { items: Array<{ brand: string }> };

    expect(normalizeBrandDisplayName("Asus")).toBe("ASUS");
    expect(normalizeBrandDisplayName("Deepcool")).toBe("DeepCool");
    expect(normalizeBrandDisplayName("SeaSonic")).toBe("Seasonic");

    const uniqueBrands = Array.from(new Set(rawCatalog.items.map((i) => i.brand)));
    expect(uniqueBrands.length).toBeGreaterThan(100);

    for (const brand of uniqueBrands) {
      const profile = getBrandVisualProfile(brand);
      expect(profile.displayName.length).toBeGreaterThan(0);
      expect(profile.monogram.length).toBeGreaterThan(0);
      expect(profile.accentHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("ranks Top 3 compatible motherboards for an AM5 CPU and filters cleanly by selected brand", () => {
    const cpu = makeComponent({
      id: "11111111-1111-4111-8111-000000000001",
      brand: "AMD",
      modelName: "Ryzen 7 7800X3D",
      socket: "AM5",
      ddrGeneration: "DDR5",
    });

    const mobos: PublicComponentDto[] = [
      makeComponent({
        id: "22222222-2222-4222-8222-000000000001",
        brand: "ASUS",
        modelName: "ROG STRIX B650E-F GAMING WIFI",
        category: { id: "cat-mb", slug: "motherboard", name: "Motherboard" },
        socket: "AM5",
        ddrGeneration: "DDR5",
        formFactor: "ATX",
        specs: {
          chipset: "B650E",
          ramSlots: 4,
          maxRamGb: 128,
          m2SlotCount: 3,
          supportedRamTypes: ["DDR5"],
        },
      }),
      makeComponent({
        id: "22222222-2222-4222-8222-000000000002",
        brand: "MSI",
        modelName: "MAG B650 TOMAHAWK WIFI",
        category: { id: "cat-mb", slug: "motherboard", name: "Motherboard" },
        socket: "AM5",
        ddrGeneration: "DDR5",
        formFactor: "ATX",
        specs: {
          chipset: "B650",
          ramSlots: 4,
          maxRamGb: 192,
          m2SlotCount: 3,
          supportedRamTypes: ["DDR5"],
        },
      }),
      makeComponent({
        id: "22222222-2222-4222-8222-000000000003",
        brand: "Gigabyte",
        modelName: "B650 AORUS ELITE AX",
        category: { id: "cat-mb", slug: "motherboard", name: "Motherboard" },
        socket: "AM5",
        ddrGeneration: "DDR5",
        formFactor: "ATX",
        specs: {
          chipset: "B650",
          ramSlots: 4,
          maxRamGb: 192,
          m2SlotCount: 3,
          supportedRamTypes: ["DDR5"],
        },
      }),
      makeComponent({
        id: "22222222-2222-4222-8222-000000000004",
        brand: "MSI",
        modelName: "PRO Z790-A WIFI (LGA1700 Incompatible)",
        category: { id: "cat-mb", slug: "motherboard", name: "Motherboard" },
        socket: "LGA1700",
        ddrGeneration: "DDR5",
        formFactor: "ATX",
        specs: {
          chipset: "Z790",
          ramSlots: 4,
          maxRamGb: 192,
          m2SlotCount: 4,
          supportedRamTypes: ["DDR5"],
        },
      }),
    ];

    const selectedItems: BuilderSelectedSlotItem[] = [{ component: cpu, quantity: 1 }];

    const allBrandsEval = evaluateStepBrandAndTopPicks({
      categorySlug: "motherboard",
      candidates: mobos,
      selectedItems,
      purpose: "GAMING",
      compatibleOnly: true,
    });

    expect(findForbiddenCommercialKeys(allBrandsEval)).toEqual([]);
    expect(allBrandsEval.topRecommendations).toHaveLength(3);
    expect(allBrandsEval.topRecommendations.every((t) => t.component.socket === "AM5")).toBe(true);
    expect(allBrandsEval.brands.map((b) => b.brandLabel)).toEqual(
      expect.arrayContaining(["ASUS", "MSI", "Gigabyte"]),
    );

    const msiOnlyEval = evaluateStepBrandAndTopPicks({
      categorySlug: "motherboard",
      candidates: mobos,
      selectedItems,
      purpose: "GAMING",
      selectedBrand: "MSI",
      compatibleOnly: true,
    });
    expect(msiOnlyEval.items).toHaveLength(1);
    expect(msiOnlyEval.items[0]?.component.modelName).toBe("MAG B650 TOMAHAWK WIFI");
  });

  it("generates a valid branded multi-section PDF document with sanitized Unicode text", async () => {
    const cpu = makeComponent({
      id: "11111111-1111-4111-8111-000000000001",
      brand: "AMD",
      modelName: "Ryzen 7 7800X3D",
      socket: "AM5",
      ddrGeneration: "DDR5",
    });

    const pdfBytes = await generatePremiumBuildReportPdf({
      buildName: "Studio Creator — 4K Rig",
      referenceCode: "BMR-261215-TEST",
      purpose: "VIDEO_EDITING",
      purposeNotes: "DaVinci Resolve -> ProRes 422 · ₹0 markup check",
      customer: {
        fullName: "Aarav Sharma",
        email: "aarav@example.com",
        phone: "+91 98765 43210",
        location: "Bengaluru",
        timeline: "This week",
      },
      selectedShop: {
        name: "Omega PC Studio",
        city: "Bengaluru",
        state: "Karnataka",
        whatsappNumber: "+919876543210",
        contactPhone: "+919876543210",
        contactEmail: "sales@omegapc.in",
      },
      items: [{ component: cpu, quantity: 1 }],
    });

    expect(pdfBytes.byteLength).toBeGreaterThan(2500);
    const header = Buffer.from(pdfBytes.slice(0, 8)).toString("ascii");
    expect(header.startsWith("%PDF-1.")).toBe(true);
  });
});
