# 05 — Three.js & Interactive 3D Engine Architecture

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 05

---

## 1. Shared Engine Consolidation (`src/components/three/pc-3d-canvas.tsx`)

Instead of introducing an isolated duplicate React Three Fiber stack or second 3D engine, Phase 5 enhanced BuildMyRig's existing `three ^0.187.0` + `OrbitControls` pipeline so both `/visualizer` and Homepage Section 04 (`[data-phase5-3d-slot="homepage-showcase"]`) share one tested architecture:

- **In-Place Live Updates (Zero Scene Teardown):** Component selection bindings (`bindingsRef`) and side tempered-glass material (`glassMaterialRef`) update materials, emissive glow, edge highlights, glass translucency (`0.12` interior focus vs `0.28` normal), and smooth `THREE.MathUtils.damp` camera fly-to targets at runtime without destroying or recreating `WebGLRenderer`.
- **Dual Theme Parity (`accentTheme`):** Preserves existing `"cyan"` mode on `/visualizer` while offering `"ember"` (`0xf05123` active highlight + `#ff845f` edges + subtle obsidian floor grid + rotating Ember cooling fan spokes) on Homepage Showcase.
- **Zero Scroll-Hijacking (`interactiveWheelGuard`):** Keeps `OrbitControls.enableZoom = false` while scrolling the homepage vertically; unlocks smoothly upon pointer click inside the stage or `Ctrl+Wheel`, and re-locks on pointer leave.
- **Visibility-Aware GPU Auto-Pause:** `IntersectionObserver` (`threshold: 0.05`) suspends `requestAnimationFrame` cleanly whenever the `<canvas>` scrolls outside viewport, while still painting frame 1 synchronously post-init so newly revealed panels never flash blank.
- **Safe Disposal:** Unmounts cleanly via `disposeObject3DResources(scene)`, `controls.dispose()`, `renderer.dispose()`, listener cleanup, and `ResizeObserver.disconnect()`.

---

## 2. Clean-Room Showcase Assembly & Asset Audit (`src/lib/three/showcase-assembly.ts`)

- Audited `public/` across the workspace: zero `.glb`/`.gltf`/`.hdr`/`.obj`/`.fbx` assets exist locally; NukePC's `/models/nukepc-build-v2.glb` and OEM decals are proprietary and intentionally omitted.
- `buildShowcaseAssemblyPlan()` reuses `evaluateBuilderConfiguration` and `build3DAssemblyPlan` (`coordinate-system.ts`, `cabinet-library.ts`) to assemble an illustrative, price-free ATX Mid-Tower workstation across 5 interactive chapters (`showcase-cpu`, `showcase-ram`, `showcase-mobo`, `showcase-gpu`, `showcase-psu`) explicitly labeled **"Parametric"** (`isExactManufacturerModel: false`).
