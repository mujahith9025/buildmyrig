/**
 * Authoritative 3D coordinate system for BuildMyRig cabinet assembly.
 *
 * Units: 1 Three.js world unit = 1 meter (1 mm = 0.001 m).
 * Origin (0, 0, 0): Bottom-center of cabinet outer footprint (y = 0 rests on studio floor).
 * Axes (right-handed Y-up):
 *   +Y : Upward (top radiator / exhaust roof)
 *   +Z : Forward (front intake bezel / front fans)
 *   -Z : Backward (motherboard rear I/O & PSU exhaust)
 *   +X : Glass side opening / viewer-facing interior (tempered glass window sits at +X edge)
 *   -X : Motherboard steel tray & cable-routing rear chamber
 */
export const SCALE_MM_TO_M = 0.001;

export const THREE_VIEW_MODES = [
  "EXTERIOR",
  "TRANSPARENT",
  "OPEN_SIDE",
  "FOCUS_COMPONENT",
  "EXPLODED",
] as const;

export type ThreeViewMode = (typeof THREE_VIEW_MODES)[number];

export const THREE_VIEW_MODE_LABELS: Record<ThreeViewMode, string> = {
  EXTERIOR: "Normal Exterior",
  TRANSPARENT: "Transparent Shell",
  OPEN_SIDE: "Open Side Interior",
  FOCUS_COMPONENT: "Component Focus",
  EXPLODED: "Exploded Assembly",
};

export interface Vector3Tuple {
  x: number;
  y: number;
  z: number;
}

/**
 * Deterministic axial explosion vectors (meters) separating sub-assemblies cleanly
 * along logical installation axes rather than arbitrary scatter.
 */
export const EXPLODED_AXES = {
  GLASS_SIDE_PANEL: { x: 0.24, y: 0, z: 0 },
  FRONT_MESH_PANEL: { x: 0, y: 0, z: 0.14 },
  TOP_PANEL: { x: 0, y: 0.14, z: 0 },
  MOTHERBOARD: { x: -0.04, y: 0, z: 0 },
  CPU: { x: 0.05, y: 0, z: 0 },
  RAM: { x: 0.09, y: 0, z: 0.03 },
  CPU_COOLER: { x: 0.14, y: 0.04, z: 0 },
  GPU: { x: 0.15, y: -0.02, z: 0.04 },
  SSD_M2: { x: 0.06, y: -0.03, z: 0 },
  HDD_CAGE: { x: 0.08, y: -0.04, z: 0.11 },
  PSU: { x: 0, y: -0.03, z: -0.16 },
  FRONT_FANS: { x: 0, y: 0, z: 0.1 },
  RADIATOR: { x: 0, y: 0.12, z: 0 },
} as const satisfies Record<string, Vector3Tuple>;

export function mmToMeters(mm: number): number {
  return Number((mm * SCALE_MM_TO_M).toFixed(4));
}
