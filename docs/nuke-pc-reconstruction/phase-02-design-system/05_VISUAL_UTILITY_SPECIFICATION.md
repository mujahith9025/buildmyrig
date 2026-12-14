# 05 — Reusable Visual Utility Specification (`.nk-cut`, `.nk-halftone`, `.nk-rule`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 02 — Hardware Visual Motif Utilities  
**Implementation Location:** [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css)

---

## 1. `.nk-cut` — Signature 30-Degree Hardware Chassis Chamfer

- **REA Grounding:** Extracted verbatim from NukePC REA (`BRAND_IDENTITY.md` L46–48; `LAYOUT_SYSTEM.md` L76): horizontal bevel cut `--nk-cut` paired with vertical cut `--nk-cut-y: calc(var(--nk-cut) * 0.5774)` (`tan(30°)`) clipping the top-left and bottom-right corners via `clip-path: polygon(...)`.
- **Available Classes & Scale Modifiers:**
  - `.nk-cut` (default `12px`)
  - `.nk-cut-xs` (`7px`), `.nk-cut-sm` (`8px`), `.nk-cut-md` (`16px`), `.nk-cut-lg` (`26px`, clamped to `16px` `< 640px`), `.nk-cut-xl` (`40px`, clamped to `24px` `< 640px`)
  - `.nk-cut-frame` (`border: 1px solid var(--nk-line)` helper for unclipped structural frames)
- **Accessibility & Interactive Safety:**
  - Standard outer `outline` is clipped at beveled corners by CSS `clip-path`. Therefore `.nk-cut:focus-visible` explicitly sets `outline: 2px solid var(--color-ring); outline-offset: -3px;` so keyboard focus indicators stay **100% visible inside the clipped polygon** without shrinking hitboxes.
  - Responsive clamp ensures large chamfers (`-lg`, `-xl`) never slice mobile headlines or button labels on `320px–390px` screens.

---

## 2. `.nk-halftone` — Theme-Aware Micro Dot-Matrix Pattern

- **REA Grounding:** Pure CSS repeating radial-gradient dot grid (`0.9px` orange dot on `9px × 9px` tile, zero raster dependencies — `COLOUR_SYSTEM.md` L92; `ICON_INVENTORY.md` L34).
- **Available Classes:**
  - `.nk-halftone`: Uniform `9px × 9px` CSS dot pattern reading `var(--nk-halftone-dot)` (`rgb(200 59 20 / 0.16)` in Light Polarity; `rgb(240 81 35 / 0.26)` in Obsidian Dark Polarity).
  - `.nk-halftone-fade`: Pairs `.nk-halftone` with `mask-image: radial-gradient(circle at 80% 80%, #000 10%, transparent 75%)` so corner/background textures melt naturally into `#0b0b0b` or `#faf7f5`.
- **Contrast & Performance Guardrail:** Opacity is calibrated to decorative subtle tints (`<= 26%`) and should be placed on background layers (`pointer-events-none`) behind text so body contrast never drops below `4.5:1`. Zero external network image fetch or repaint cost.

---

## 3. `.nk-rule` — Gradient Hardware Divider Rule

- **REA Grounding:** Extracted from `COLOUR_SYSTEM.md` L91 (`linear-gradient(90deg, var(--nk-orange) 0, rgba(240,81,35,.35) 60%, rgba(240,81,35,0) 100%)`).
- **Available Classes:**
  - `.nk-rule`: `display: block; width: 100%; height: 1px; border: 0;` fading smoothly from brand orange (`--nk-rule-start`) through translucent ember (`--nk-rule-mid`) to `transparent`.
  - `.nk-rule-center`: Symmetrical center-weighted glow divider (`25% -> 50% -> 75%`).
  - `.nk-rule-muted`: Neutral border hairline rule (`--color-border-strong` -> `--color-border` -> `transparent`) for lower-emphasis catalog dividers.
- **Usage Scope:** Applied to headings, section boundaries, and summary dividers in Phases 3–6; homepage/navigation consumption intentionally deferred out of Phase 2.
