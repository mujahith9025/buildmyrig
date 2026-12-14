# 03 — Motion System & GSAP Lifecycle Architecture

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 05

---

## 1. Dependency Audit & Justification (`gsap`)

- **Package Added:** `gsap ^3.15.1` (`npm install gsap`, `0` security vulnerabilities).
- **Justification:** Reconstructs NukePC REA's GSAP timeline sequencing, `ScrollTrigger` once-only reveals, desktop-vs-mobile `gsap.matchMedia()` breakpoints, and safe React unmount lifecycle (`gsap.context()`).
- **Existing Coverage:** Next.js / Tailwind CSS lack cross-element timeline sequencing + responsive `matchMedia` scroll-trigger orchestration with single-call cleanup.
- **License:** Standard "No Charge" GSAP License (`https://gsap.com/standard-license`).
- **Framework Stability:** React (`19.3.1`) and Next.js (`16.5.0`) kept unchanged.

---

## 2. Motion Design Tokens (`src/lib/motion/motion-tokens.ts`)

| Token Group | Values | Role |
| --- | --- | --- |
| `MOTION_EASE` | `entrance: "power3.out"`, `ui: "power2.out"`, `float: "sine.inOut"` | Crisp architectural hardware snap matching NukePC curves. |
| `MOTION_DURATION` | `heroEnter: 0.65s`, `sectionReveal: 0.65s`, `cardReveal: 0.55s`, `micro: 0.22s`, `glowFloat: 5.5s` | Fast initial entrance (`<= 0.65s`) without blocking input. |
| `MOTION_STAGGER` | `heroItems: 0.1s`, `gridCards: 0.08s`, `workflowSteps: 0.07s` | Cohesive rhythmic cascades halved cleanly on compact viewports (`< 768px`). |
| `MOTION_DISTANCE` | `heroY: 16px`, `sectionY: 22px`, `mobileY: 12px` | Subtle upward settle preventing jarring viewport shifts or horizontal clipping. |
| `MOTION_SCROLL` | `start: "top 86%"` (`once: true`) | Early single-fire trigger ensuring visibility ahead of user gaze. |

---

## 3. Lifecycle Safety (`src/lib/motion/gsap-config.ts`)

1. `ensureGsapRegistered()` registers `ScrollTrigger` idempotently once per browser session.
2. `mountResponsiveMotionScope(scopeEl, setupMotion)` wraps everything inside `gsap.matchMedia()` across 3 explicit channels:
   - `(prefers-reduced-motion: reduce)` -> exits immediately cleanly with zero motion/loops.
   - `(prefers-reduced-motion: no-preference) and (min-width: 768px)` -> full desktop/tablet timing + hero halo pulse.
   - `(prefers-reduced-motion: no-preference) and (max-width: 767px)` -> compact mobile motion profile (`y <= 12px`, reduced staggers, no infinite background pulses).
3. Inside active media matches, `gsap.context(..., scopeEl)` scopes all selector queries strictly to `#home-story-root` and cleans up all tweens, inline styles (`clearProps`), and `ScrollTrigger` listeners deterministically via `mm.revert()` on route change or unmount.
