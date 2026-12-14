# 06 — Interactive 3D Features, Controls & Responsive Behaviour

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 05

---

## 1. Interactive Homepage Experience (`src/components/customer/home/home-visualizer-showcase-client.tsx`)

- **Lazy Boundary (Zero Upfront WebGL Cost):** Initial `/` mount displays an interactive dark `.nk-halftone` stage (`data-testid="showcase-3d-launch"`) with **0** `<canvas>` elements in the DOM. Hovering or focusing any launch/chapter control pre-fetches the dynamic Three.js chunk (`import("@/components/three/pc-3d-canvas")`).
- **Stage Lifecycle (`IDLE` -> `LOADING` -> `ACTIVE` / `ERROR`):**
  - Displays progressive `0% -> 100%` percentage state (`Initializing Parametric 3D Stage`) during chunk import.
  - Recovers cleanly on WebGL failure or chunk load failure via `"Retry 3D Stage"` and `"Use 2D Schematic"` buttons (`Pc2DFallback`).
- **User & Keyboard Controls:**
  - **Mouse & Touch:** Single-pointer drag orbits; two-finger pinch zooms/pans (`ONE: ROTATE, TWO: DOLLY_PAN`); tapping a mesh highlights its matching hardware chapter; clicking `"Exploded"` switches between assembled `OPEN_SIDE` and `EXPLODED` axes (`EXPLODED_AXES`); `"Reset View"` flies smoothly back to full rig overview.
  - **Keyboard Accessibility:** `ArrowRight` / `ArrowLeft` steps chapters cleanly `01`–`05`; `Escape` resets to full rig overview (`-1`); live status changes broadcast through `<p className="sr-only" aria-live="polite">`.
  - **Battery & GPU Hygiene:** `"Power off 3D preview"` button explicitly tears down the WebGL context cleanly returning to `IDLE` (`canvas count === 0`).

---

## 2. Multi-Breakpoint Adaptation (`320px`–`1920px`)

Verified overflow-free across all 17 Phase 5 widths (`320`, `360`, `375`, `390`, `414`, `430`, `640`, `768`, `820`, `900`, `1024`, `1099`, `1100`, `1280`, `1440`, `1600`, `1920`):

- **Desktop (`>= 1024px`):** Side-by-side square WebGL showcase (`max-h-[560px]`) paired with `01`–`05` interactive chapter panel, standard DPR up to `2`, soft shadows enabled on capable hardware.
- **Tablet (`768px`–`1023px`):** Clean single-column vertical flow (`min-h-[540px]`) with full HUD, `340px` WebGL viewport, unclipped toolbar, and interactive chapter cards below (`06_tablet_768_3d_showcase.png`).
- **Mobile (`320px`–`767px`):** Expanded active height (`min-h-[480px]`, `280px` dedicated canvas bay) preventing button-bar overlap (`08_mobile_390_light_3d.png`), `LOW_MOBILE` profile (`maxPixelRatio: 1.25`, `shadowsEnabled: false`), instant toggle to accessible `2D Schematic`, and zero scroll locking.
