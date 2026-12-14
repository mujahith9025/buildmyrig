# 07 — Performance Engineering & Accessibility Compliance Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 05

---

## 1. Initial Bundle Impact & Core Web Vitals (Phase 4 Baseline vs Phase 5 Post-Implementation)

Measured via `npx playwright test tests/e2e/phase39-reliability-perf.spec.ts --workers=1` against production Next.js server (`390×844` mobile viewport):

| Route | Metric | Phase 4 Baseline (`task-4860`) | Phase 5 Post-GSAP & Lazy 3D (`task-5033`) | Delta / Observation |
| --- | --- | --- | --- | --- |
| `/` | `ttfbMs` | `18 ms` | `11 ms` | Fast SSR response retained |
| `/` | `domInteractiveMs` | `166 ms` | `71 ms` | Hero interactive without 3D chunk parse |
| `/` | `fcpMs` / `lcpMs` | `940 ms` | `400 ms` | Zero `opacity: 0` hero LCP trap |
| `/` | `cls` | `0` | `0` | Zero layout shift maintained |
| `/visualizer` | `visualizerToggleInteractionMs` | `537 ms` | `176 ms` | **67% faster** via `bindingsRef` in-place highlight without rebuilding `WebGLRenderer` |
| `/` -> `/visualizer` | Chunk separation | Static `pc-3d-canvas` only on `/visualizer` | Lazy chunk split (`dynamic(..., { ssr: false })`, largest JS chunks `581 KB`, `266 KB`, `234 KB` post-Three.js code-split) | `0` Three.js bytes executed on `/` prior to explicit click/hover |

---

## 2. Accessibility & Reduced-Motion Engineering Verification

- **Contrast Fix During Audit:** Initial Phase 5 test run caught low contrast (`1.21`–`1.5:1`) when GSAP `ScrollTrigger` held offscreen un-scrolled panels at `opacity: 0.12` during top-of-page Axe scanning. Fixed cleanly in `HomeMotionOrchestrator` by driving entrance reveals strictly via GPU `transform` (`y` & `scale`) while keeping text/surface `opacity: 1` across all scroll thresholds.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Verified live in `phase5-motion-3d.spec.ts`:
  - `gsap.matchMedia()` bypasses entrance/scroll/glow tweens cleanly; below-fold FAQ sections report `opacity: 1` immediately.
  - `Pc3DCanvas` disables OrbitControls damping inertia, halts cooling fan rotor spin, and snaps camera targets instantaneously.
- **WCAG 2.2 AA (`AxeBuilder`):** `0` critical or serious violations verified across both Light and toggled Dark themes even with the interactive 3D stage active.
- **Zero Price Leakage:** Inspected unit (`phase5-motion-3d.test.ts` -> `findForbiddenCommercialKeys(plan) === []`) and runtime DOM text checks verified zero pricing data in 3D geometry, chapter specs, tooltips, or HUD.
