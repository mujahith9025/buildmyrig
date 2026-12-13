import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  evaluateBuilderConfiguration,
  type BuilderSelectedSlotItem,
} from "@/lib/builder/compatibility";
import { disposeObject3DResources, validateSafe3DAssetUrl } from "@/lib/three/asset-pipeline";
import { resolveCabinetModelSpec } from "@/lib/three/cabinet-library";
import { build3DAssemblyPlan } from "@/lib/three/component-placement";
import { EXPLODED_AXES, mmToMeters, THREE_VIEW_MODES } from "@/lib/three/coordinate-system";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import type { PublicComponentDto } from "@/services/catalogue.service";

function makeComp(
  overrides: Partial<PublicComponentDto> & { categorySlug: string; categoryName: string },
): PublicComponentDto {
  return {
    id: overrides.id ?? "comp-1",
    slug: overrides.slug ?? "comp-1",
    skuCode: overrides.skuCode ?? "SKU-1",
    brand: overrides.brand ?? "TestBrand",
    modelName: overrides.modelName ?? "Model X",
    shortSpecSummary: null,
    description: null,
    warrantyText: null,
    category: {
      id: `cat-${overrides.categorySlug}`,
      slug: overrides.categorySlug,
      name: overrides.categoryName,
    },
    socket: overrides.socket ?? null,
    ddrGeneration: overrides.ddrGeneration ?? null,
    formFactor: overrides.formFactor ?? null,
    tdpWatts: overrides.tdpWatts ?? null,
    peakWatts: overrides.peakWatts ?? null,
    wattageRating: overrides.wattageRating ?? null,
    hasIgpu: overrides.hasIgpu ?? null,
    lengthMm: overrides.lengthMm ?? null,
    heightMm: overrides.heightMm ?? null,
    specs: overrides.specs ?? {},
    compatibilityReadiness: { ready: true, missingAttributes: [] },
    primaryImageUrl: null,
    images: [],
    shopAvailability: overrides.shopAvailability ?? null,
  };
}

describe("Phase 32 Interactive 3D Builder, Placement Rules & Asset Pipeline", () => {
  it("converts millimeter dimensions accurately and provides non-OEM disclaimers for cabinets", () => {
    expect(mmToMeters(350)).toBe(0.35);
    expect(THREE_VIEW_MODES).toContain("EXPLODED");
    expect(EXPLODED_AXES.GLASS_SIDE_PANEL.x).toBeGreaterThan(0);

    const genericRef = resolveCabinetModelSpec(null);
    expect(genericRef.archetypeId).toBe("MID_TOWER_ATX");
    expect(genericRef.isExactManufacturerModel).toBe(false);
    expect(genericRef.representationType).toBe("PROCEDURAL_PARAMETRIC");
    expect(genericRef.disclaimer).toContain("generic ATX reference enclosure");

    const itxCase = resolveCabinetModelSpec(
      makeComp({
        id: "cab-itx",
        categorySlug: "cabinet",
        categoryName: "Cabinet",
        brand: "CoolerMaster",
        modelName: "NR200P",
        formFactor: "Mini-ITX",
        specs: {
          supportedMoboFormFactors: ["Mini-ITX"],
          maxGpuLengthMm: 330,
          maxCpuCoolerHeightMm: 155,
        },
      }),
    );
    expect(itxCase.archetypeId).toBe("MINI_ITX_SFF");
    expect(itxCase.isExactManufacturerModel).toBe(false);
    expect(itxCase.maxGpuLengthMm).toBe(330);
    expect(itxCase.disclaimer).toContain("Not an OEM textured CAD model");
  });

  it("places internal PC components inside cabinet mounting zones, separates peripherals, and flags conflicts cleanly", () => {
    const cab = makeComp({
      id: "cab-atx",
      categorySlug: "cabinet",
      categoryName: "Cabinet",
      brand: "NZXT",
      modelName: "H5 Flow",
      specs: {
        supportedMoboFormFactors: ["ATX", "Micro-ATX"],
        maxGpuLengthMm: 320,
        maxCpuCoolerHeightMm: 165,
      },
    });
    const mobo = makeComp({
      id: "mobo-1",
      categorySlug: "motherboard",
      categoryName: "Motherboard",
      brand: "MSI",
      modelName: "B650M",
      socket: "AM5",
      ddrGeneration: "DDR5",
      formFactor: "Micro-ATX",
      specs: { chipset: "B650", ramSlots: 4, maxRamGb: 192, m2SlotCount: 2, sataPorts: 4 },
    });
    const cpu = makeComp({
      id: "cpu-1",
      categorySlug: "processor",
      categoryName: "Processor",
      brand: "AMD",
      modelName: "Ryzen 7 7800X3D",
      socket: "AM5",
      tdpWatts: 120,
      specs: { cores: 8, threads: 16, supportedRamTypes: ["DDR5"] },
    });
    const ram = makeComp({
      id: "ram-1",
      categorySlug: "ram",
      categoryName: "RAM",
      ddrGeneration: "DDR5",
      heightMm: 42,
      specs: { totalCapacityGb: 32, capacityPerStickGb: 16, sticksInKit: 2, frequencyMhz: 6000 },
    });
    // GPU longer than cabinet maxGpuLengthMm (355 > 320) -> triggers conflict!
    const longGpu = makeComp({
      id: "gpu-long",
      categorySlug: "gpu",
      categoryName: "Graphics Card",
      brand: "ASUS",
      modelName: "Strix Long 4090",
      lengthMm: 355,
      tdpWatts: 450,
      specs: { vramGb: 24, powerConnectors: ["1x 16-pin"] },
    });
    const aio = makeComp({
      id: "cooler-aio",
      categorySlug: "cpu-cooler",
      categoryName: "CPU Cooler",
      brand: "Arctic",
      modelName: "Liquid Freezer III 240",
      specs: { coolerType: "AIO", radiatorSizeMm: 240, supportedSockets: ["AM5"] },
    });
    const ssd = makeComp({
      id: "ssd-1",
      categorySlug: "ssd",
      categoryName: "SSD",
      formFactor: "M.2 2280",
      specs: { capacityGb: 1000, interface: "NVMe PCIe 4.0" },
    });
    const psu = makeComp({
      id: "psu-1",
      categorySlug: "psu",
      categoryName: "Power Supply",
      wattageRating: 850,
      specs: { connectors: { native16Pin: 1, pcie8Pin: 3, eps8Pin: 2, sata: 6 } },
    });
    const monitor = makeComp({
      id: "mon-1",
      categorySlug: "monitor",
      categoryName: "Monitor",
      brand: "LG",
      modelName: "UltraGear 27GP850",
    });

    const items: BuilderSelectedSlotItem[] = [
      cab,
      mobo,
      cpu,
      ram,
      longGpu,
      aio,
      ssd,
      psu,
      monitor,
    ].map((component) => ({ component, quantity: 1 }));
    const evalReport = evaluateBuilderConfiguration(items, "GAMING");
    const plan = build3DAssemblyPlan(items, evalReport);

    // 2 RAM sticks + 1 AIO block + 1 AIO radiator + mobo + cpu + gpu + ssd + psu = 9 placed nodes
    expect(plan.nodes.length).toBe(9);
    expect(plan.nodes.some((n) => n.slotType === "radiator")).toBe(true);
    expect(plan.unvisualizedComponents).toHaveLength(1);
    expect(plan.unvisualizedComponents[0]?.modelName).toBe("UltraGear 27GP850");

    const gpuNode = plan.nodes.find((n) => n.slotType === "gpu");
    expect(gpuNode?.clearanceStatus).toBe("CONFLICT");
    expect(plan.hasPhysicalConflict).toBe(true);
    expect(findForbiddenCommercialKeys(plan)).toEqual([]);
  });

  it("enforces CSP-safe GLB/GLTF asset URLs and disposes Three.js WebGL resources cleanly", () => {
    expect(validateSafe3DAssetUrl("/models/atx-chassis.glb")).toBe("/models/atx-chassis.glb");
    expect(
      validateSafe3DAssetUrl(
        "https://abcproject.supabase.co/storage/v1/object/public/models/case.gltf",
      ),
    ).not.toBeNull();
    expect(validateSafe3DAssetUrl("https://evil.example.com/model.glb")).toBeNull();
    expect(validateSafe3DAssetUrl("/models/case.obj")).toBeNull();

    // Verify full geometry + material disposal without memory leak
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const geoSpy = vi.spyOn(geo, "dispose");
    const matSpy = vi.spyOn(mat, "dispose");
    group.add(new THREE.Mesh(geo, mat));

    const disposed = disposeObject3DResources(group);
    expect(disposed).toBe(1);
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
  });
});
