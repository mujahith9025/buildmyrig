import { describe, expect, it } from "vitest";
import {
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_STAGGER,
} from "@/lib/motion/motion-tokens";
import { buildShowcaseAssemblyPlan, SHOWCASE_CHAPTERS } from "@/lib/three/showcase-assembly";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";

describe("Phase 5 Motion Tokens & Homepage 3D Showcase Architecture", () => {
  it("exposes coherent GPU motion timing and easing tokens", () => {
    expect(MOTION_EASE.entrance).toBe("power3.out");
    expect(MOTION_DURATION.heroEnter).toBeGreaterThan(0);
    expect(MOTION_STAGGER.heroItems).toBeGreaterThan(0);
    expect(MOTION_DISTANCE.heroY).toBeGreaterThan(0);
  });

  it("builds a zero-conflict, price-free parametric showcase plan matching all 5 homepage chapters", () => {
    const plan = buildShowcaseAssemblyPlan();

    expect(plan.cabinet.archetypeId).toBe("MID_TOWER_ATX");
    expect(plan.cabinet.isExactManufacturerModel).toBe(false);
    expect(plan.hasPhysicalConflict).toBe(false);
    expect(findForbiddenCommercialKeys(plan)).toEqual([]);

    const placedIds = new Set(plan.nodes.map((n) => n.componentId));
    expect(SHOWCASE_CHAPTERS).toHaveLength(5);
    for (const chapter of SHOWCASE_CHAPTERS) {
      expect(chapter.targetComponentId).toBeTruthy();
      expect(placedIds.has(chapter.targetComponentId!)).toBe(true);
    }
  });
});
