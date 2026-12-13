import type { Object3D } from "three";

export const ALLOWED_3D_ASSET_EXTENSIONS = [".glb", ".gltf"] as const;

export type DeviceQualityTier = "LOW_MOBILE" | "STANDARD";

export interface ThreeDeviceProfile {
  tier: DeviceQualityTier;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  maxPolygonBudget: number;
  prefersReducedMotion: boolean;
}

export type ThreeRenderCapabilityStatus =
  "WEBGL_READY" | "WEBGL_UNAVAILABLE" | "REDUCED_MOTION_2D_PREFERRED";

/**
 * Detects browser WebGL capabilities and reduced-motion preferences cleanly without throwing.
 */
export function detectThreeDeviceProfile(): {
  capability: ThreeRenderCapabilityStatus;
  profile: ThreeDeviceProfile;
  reason: string | null;
} {
  if (typeof window === "undefined") {
    return {
      capability: "WEBGL_UNAVAILABLE",
      profile: {
        tier: "LOW_MOBILE",
        maxPixelRatio: 1,
        shadowsEnabled: false,
        maxPolygonBudget: 35_000,
        prefersReducedMotion: true,
      },
      reason: "Server environment cannot initialize WebGL.",
    };
  }

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isNarrowViewport = window.innerWidth < 768;
  const hwCores =
    typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 4;
  const isLowEnd = isNarrowViewport || hwCores <= 4;

  let webglAvailable = false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    webglAvailable = Boolean(gl);
    if (gl && "getExtension" in gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    webglAvailable = false;
  }

  const profile: ThreeDeviceProfile = {
    tier: isLowEnd ? "LOW_MOBILE" : "STANDARD",
    maxPixelRatio: isLowEnd ? 1.25 : 2,
    shadowsEnabled: !isLowEnd,
    maxPolygonBudget: isLowEnd ? 35_000 : 80_000,
    prefersReducedMotion,
  };

  if (!webglAvailable) {
    return {
      capability: "WEBGL_UNAVAILABLE",
      profile,
      reason: "WebGL is unavailable or disabled on this browser/device.",
    };
  }

  return {
    capability: "WEBGL_READY",
    profile,
    reason: null,
  };
}

/**
 * Validates optional external or local GLB/GLTF URLs against BuildMyRig CSP origins.
 * Blocks unverified external domains and non-GLB/GLTF extensions.
 */
export function validateSafe3DAssetUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  const trimmed = url.trim();

  const lower = trimmed.split("?")[0]!.toLowerCase();
  const hasAllowedExt = ALLOWED_3D_ASSET_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExt) return null;

  if (trimmed.startsWith("/models/")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co")) {
      return trimmed;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Recursively disposes GPU geometries, materials, and textures to prevent WebGL memory leaks
 * during route transitions, component replacements, or unmount.
 */
export function disposeObject3DResources(root: Object3D): number {
  let disposedCount = 0;
  root.traverse((obj) => {
    const meshLike = obj as {
      geometry?: { dispose?: () => void };
      material?: unknown;
    };
    if (meshLike.geometry && typeof meshLike.geometry.dispose === "function") {
      meshLike.geometry.dispose();
      disposedCount += 1;
    }
    const materials = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
    for (const mat of materials) {
      if (!mat || typeof mat !== "object") continue;
      const typedMat = mat as {
        dispose?: () => void;
        map?: { dispose?: () => void };
        normalMap?: { dispose?: () => void };
        roughnessMap?: { dispose?: () => void };
      };
      typedMat.map?.dispose?.();
      typedMat.normalMap?.dispose?.();
      typedMat.roughnessMap?.dispose?.();
      typedMat.dispose?.();
    }
  });
  return disposedCount;
}
