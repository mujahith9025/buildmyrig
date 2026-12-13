# Phase 32 – Interactive 3D PC Builder & Cabinet Visualization (`THREE_D_PC_BUILDER.md`)

## 1. Architecture & Integration
The 3D visualization experience complements the core two-dimensional PC Builder (`/builder`) via a dedicated, lazy-loaded workspace (`/visualizer`, [`src/app/(customer)/visualizer/page.tsx`](file:///d:/My%20Project/BuildMyRig/src/app/%28customer%29/visualizer/page.tsx)) rendered by [`Pc3DVisualizer`](file:///d:/My%20Project/BuildMyRig/src/components/three/pc-3d-visualizer.tsx) and [`Pc3DCanvas`](file:///d:/My%20Project/BuildMyRig/src/components/three/pc-3d-canvas.tsx).

- **Approved Rendering Stack**: `three` + `@types/three` (approved before installation; dynamically loaded client-side via `next/dynamic(..., { ssr: false })`).
- **Non-Destructive Integration**: Inspecting, rotating, exploding, or clicking components in 3D never modifies persisted `pc_builds` records. Replacing or editing components navigates back cleanly to `/builder?buildId=...`.
- **Supported View Modes (`THREE_VIEW_MODES`)**:
  1. `EXTERIOR`: Tempered glass side panel (`+X`) + aluminum/steel chassis framing.
  2. `TRANSPARENT`: Translucent enclosure walls (`opacity: 0.16`) revealing all interior component footprints.
  3. `OPEN_SIDE`: Glass panel hidden for direct interior component inspection.
  4. `FOCUS_COMPONENT`: Smoothly orbits and centers camera target onto the selected component node.
  5. `EXPLODED`: Separates glass panel, top panel, front bezel, motherboard, CPU, cooler, radiator, RAM sticks, GPU, SSD/HDD bays, PSU, and fans along deterministic `EXPLODED_AXES`.
- **Commercial Privacy**: Zero prices or shop commercial margins exist anywhere in 3D DTOs or inspection UI (`assertCustomerPricePrivacy`).
