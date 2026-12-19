import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { unzipSync } from "node:zlib";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { BuilderSelectedSlotItem } from "@/lib/builder/compatibility";
import { getBrandVisualProfile, normalizeBrandDisplayName } from "@/lib/catalogue/brand-registry";
import { generatePremiumBuildReportPdf } from "@/lib/pdf/build-report-pdf";
import {
  sanitizeReportObjectKey,
  signBuildReportToken,
  verifyBuildReportToken,
} from "@/lib/pdf/report-storage";
import { evaluateStepBrandAndTopPicks } from "@/lib/recommendations/engine";
import { autoBuildRequestSchema } from "@/lib/validation/builder-wizard";
import {
  assertCustomerPricePrivacy,
  findForbiddenCommercialKeys,
} from "@/lib/validation/price-guard";
import {
  buildWhatsAppClickToChatUrl,
  buildWizardShopWhatsAppMessage,
} from "@/lib/whatsapp/message-builder";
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
    expect(allBrandsEval.brands.every((b) => b.compatibleCount > 0)).toBe(true);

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

    const parsedPdf = await PDFDocument.load(pdfBytes);
    const decodedPdfText = parsedPdf.context
      .enumerateIndirectObjects()
      .map(([, obj]) => {
        if (!(obj instanceof PDFRawStream)) return "";
        try {
          return unzipSync(obj.contents).toString("latin1");
        } catch {
          return Buffer.from(obj.contents).toString("latin1");
        }
      })
      .join("\n")
      .replace(/<([0-9A-Fa-f]+)>/g, (_, hex: string) => Buffer.from(hex, "hex").toString("latin1"));

    expect(decodedPdfText).toContain("BUILD TARGET & COMPATIBILITY");
    expect(decodedPdfText).not.toContain("POWER PROFILE");
    expect(decodedPdfText).not.toContain("PSU Rec:");
    expect(decodedPdfText).not.toContain("PSU Power Calculator");
  });

  it("filters RAM capacities (4GB/8GB/16GB/32GB) and Storage tiers (256GB/512GB/1TB/2TB) cleanly including 4GB catalog kits", () => {
    const rawCatalog = JSON.parse(
      readFileSync(resolve(process.cwd(), "data/catalog/curated-master-catalog.json"), "utf8"),
    ) as { items: Array<Record<string, unknown>> };

    const mapCat = (slug: string, idPrefix: string) =>
      rawCatalog.items
        .filter((r) => r.categorySlug === slug)
        .map((r, idx) =>
          makeComponent({
            id: `${idPrefix}-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
            slug: String(r.slug),
            skuCode: String(r.skuCode),
            brand: String(r.brand),
            modelName: String(r.modelName),
            shortSpecSummary: String(r.shortSpecSummary ?? ""),
            category: { id: `cat-${slug}`, slug, name: slug.toUpperCase() },
            socket: (r.socket as string | null) ?? null,
            ddrGeneration: (r.ddrGeneration as string | null) ?? null,
            formFactor: (r.formFactor as string | null) ?? null,
            tdpWatts: (r.tdpWatts as number | null) ?? null,
            specs: (r.specs as Record<string, unknown>) ?? {},
          }),
        );

    const ramPool = mapCat("ram", "33333333");
    const ram4 = evaluateStepBrandAndTopPicks({
      categorySlug: "ram",
      candidates: ramPool,
      selectedItems: [],
      capacityTier: "4GB",
    });
    expect(ram4.items.length).toBeGreaterThanOrEqual(4);
    expect(ram4.items.every((i) => Number(i.component.specs.totalCapacityGb) === 4)).toBe(true);

    const ram16 = evaluateStepBrandAndTopPicks({
      categorySlug: "ram",
      candidates: ramPool,
      selectedItems: [],
      capacityTier: "16GB",
    });
    expect(ram16.items.length).toBeGreaterThan(20);
    expect(ram16.items.every((i) => Number(i.component.specs.totalCapacityGb) === 16)).toBe(true);

    const ssdPool = mapCat("ssd", "44444444");
    const ssd512 = evaluateStepBrandAndTopPicks({
      categorySlug: "ssd",
      candidates: ssdPool,
      selectedItems: [],
      capacityTier: "512GB",
    });
    expect(ssd512.items.length).toBeGreaterThanOrEqual(20);
    expect(
      ssd512.items.every((i) => {
        const cap = Number(i.component.specs.capacityGb);
        return cap >= 480 && cap <= 512;
      }),
    ).toBe(true);

    const hddPool = mapCat("hdd", "55555555");
    const hdd2tb = evaluateStepBrandAndTopPicks({
      categorySlug: "hdd",
      candidates: hddPool,
      selectedItems: [],
      capacityTier: "2TB",
    });
    expect(hdd2tb.items.length).toBeGreaterThanOrEqual(10);
    expect(hdd2tb.items.every((i) => Number(i.component.specs.capacityGb) >= 1920)).toBe(true);
  });

  it("validates PDF report object keys, HMAC tokens, and shop WhatsApp handoff payload with zero prices", () => {
    expect(sanitizeReportObjectKey("BMR-261218-1234-a1b2c3d4.pdf")).toBe(
      "BMR-261218-1234-a1b2c3d4.pdf",
    );
    expect(sanitizeReportObjectKey("../etc/passwd")).toBeNull();
    expect(sanitizeReportObjectKey("subdir/BMR-1234.pdf")).toBeNull();
    expect(sanitizeReportObjectKey("not-bmr.pdf")).toBeNull();

    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "unit-test-service-role-secret";
    try {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const key = "BMR-261218-9999-deadbeef.pdf";
      const token = signBuildReportToken(key, futureExp);
      expect(token).toMatch(/^[a-f0-9]{24}$/);
      expect(verifyBuildReportToken(key, futureExp, token)).toBe(true);
      expect(verifyBuildReportToken("BMR-261218-9999-00000000.pdf", futureExp, token)).toBe(false);
      expect(verifyBuildReportToken(key, futureExp - 7200, token)).toBe(false);
    } finally {
      if (prevKey === undefined) {
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      } else {
        process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
      }
    }

    const pdfUrl =
      "https://buildmyrig-six.vercel.app/api/v1/builder/report-pdf/file?k=BMR-261218-9999.pdf&e=1800000000&s=0123456789abcdef01234567";
    const msg = buildWizardShopWhatsAppMessage({
      referenceCode: "BMR-261218-9999",
      buildName: "Gaming Rig",
      purpose: "GAMING",
      compatibilityOutcome: "COMPATIBLE",
      customer: {
        fullName: "Aarav Sharma",
        phone: "+91 98765 43210",
        email: "aarav@example.com",
        location: "Chennai",
      },
      shopName: "BLS Laptop Service",
      shopCity: "Chennai",
      pdfReportUrl: pdfUrl,
      items: [
        {
          categoryName: "Processor",
          brand: "AMD",
          modelName: "Ryzen 7 7800X3D",
          quantity: 1,
        },
      ],
    });

    expect(msg).toContain("Branded PDF Report:");
    expect(msg).toContain(pdfUrl);
    expect(msg).toContain("Ryzen 7 7800X3D");
    expect(assertCustomerPricePrivacy({ msg })).toEqual({ msg });
    const waUrl = buildWhatsAppClickToChatUrl("919789860286", msg);
    expect(waUrl).toContain("https://wa.me/919789860286?text=");
  });

  it("validates 1-Click Smart Auto-Build request tiers and rejects invalid tier names", () => {
    const valid = autoBuildRequestSchema.parse({
      purpose: "GAMING",
      tier: "BALANCED",
      cpuBrandPreference: "AMD",
      shopSlug: "bls-laptop-service",
    });
    expect(valid.purpose).toBe("GAMING");
    expect(valid.tier).toBe("BALANCED");
    expect(() =>
      autoBuildRequestSchema.parse({ purpose: "GAMING", tier: "UNLIMITED_PRICE" }),
    ).toThrow();
  });
});
