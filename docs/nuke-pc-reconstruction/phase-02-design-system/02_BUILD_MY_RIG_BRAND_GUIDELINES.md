# 02 — Build My Rig Original Brand Guidelines

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 02 — Brand Identity Specification

---

## 1. Brand Positioning & Personality

**Brand Identity:** BuildMyRig is a **mobile-first, multi-vendor custom PC configuration platform** that empowers customers to design hardware-verified builds with trusted local computer shops—without sales pressure, opaque pricing tricks, or compatibility guesswork.

- **Brand Tone (`brand` Skill Alignment):** Confident, technically precise, approachable, and transparent. Speaks in clear hardware terminology (`Socket`, `TDP Headroom`, `VRM Clearance`, `Shop Stock`) rather than vague marketing hype.
- **Original Clean-Room Guarantee:** Zero NukePC brand names, ribbons, mascots, product photography, or e-commerce copy are reused anywhere in BuildMyRig.

---

## 2. Core Brand Palette

| Role | Token Reference | Light Mode (Warm Frost) | Dark Mode (Obsidian Dark) | Intended Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Brand Ember Orange (Identity)** | `--brand-orange` / `--brand-orange-vivid` | `#f05123` / `#ff5123` | `#f05123` / `#ff5123` | Chamfer rules, vector accents, glows, large display highlights |
| **Primary Interactive Fill** | `--color-primary` | **`#bf3710`** (`#ffffff` ink) | **`#ff6a3d`** (`#0b0b0b` ink) | Primary CTAs, active tabs, form switches, focus outlines (`>= 4.5:1` AA across all surfaces) |
| **Primary Hover State** | `--color-primary-hover` | `#a52d0c` | `#ff825c` | Pointer hover elevation on filled buttons & active borders |
| **Canvas Ground** | `--color-bg` | `#faf7f5` (Warm Frost) | `#0b0b0b` (Obsidian) | Primary document canvas background |
| **Elevated Surface / Card** | `--color-surface` | `#ffffff` | `#16161a` | Product cards, form containers, dialogs, shop dashboards |
| **Technical Precision Teal** | `--color-accent` | `#0f766e` | `#2dd4bf` | Compatibility passes, technical telemetry & secondary pills |

**Restraint Rule:** Orange is strictly reserved for primary actions, active focus indicators, hardware hairline rules (`.nk-rule`), and key emphasis—never flooding body copy, full paragraphs, or every card border.

---

## 3. Original Logo System (`public/brand/`)

Replaces BuildMyRig's earlier generic 2×2 blue/teal HTML squares with an original **chamfered quad-core chassis prism** SVG emblem (referencing a top-left and bottom-right beveled ATX enclosure enclosing four modular hardware blocks: motherboard/CPU/GPU/PSU architecture) paired with uppercase tracking `BUILDMYRIG`.

| Asset File | ViewBox | Polarity / Background | Intended Rollout Phase |
| :--- | :---: | :--- | :--- |
| [buildmyrig-mark-color.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-mark-color.svg) | `0 0 48 48` | Universal full-color obsidian & orange mark | App icon previews, square badges (Phases 3–4) |
| [buildmyrig-mark-dark.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-mark-dark.svg) | `0 0 48 48` | Obsidian `#16161a` tile w/ `#FAF7F5` & `#FF6A3D`/`#FF5123` | Dark headers, mobile dock, dark auth cards (Phase 3) |
| [buildmyrig-mark-light.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-mark-light.svg) | `0 0 48 48` | Light canvas tile w/ `#0B0B0B` frame & `#F05123`/`#BF3710` | Light Warm Frost headers, print/PDF summaries (Phases 3, 6) |
| [buildmyrig-mark-mono.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-mark-mono.svg) | `0 0 48 48` | `currentColor` pure vector silhouette | Footers, disabled/watermark slots, SVG sprites |
| [buildmyrig-wordmark-dark.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-wordmark-dark.svg) | `0 0 236 48` | Frost text (`BUILDMY`) + `#FF6A3D` (`RIG`) on dark bg | Storefront Obsidian header & footer (Phases 3–4) |
| [buildmyrig-wordmark-light.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-wordmark-light.svg) | `0 0 236 48` | Obsidian text (`BUILDMY`) + `#BF3710` (`RIG`) on Frost bg | Light header, auth pages, print views (Phases 3, 6) |
| [buildmyrig-wordmark-mono.svg](file:///d:/My%20Project/BuildMyRig/public/brand/buildmyrig-wordmark-mono.svg) | `0 0 236 48` | `currentColor` vector lockup | Monochrome documents & partner cobranding |

### Logo Usage Rules (Enforced in Phase 3+)
1. **No Embedded Rasters or SVG Filters:** All 7 brand SVGs use pure polygon/rect/text primitives (`< 1 KB` each).
2. **Minimum Clear Space:** Maintain at least `0.25 × emblem height` (`12px` at `48px` height) padding around the mark/wordmark.
3. **Phase 2 Scope Preservation:** Existing UI headers (`brand-mark.tsx`) and PWA icons (`favicon.svg`, `icon-192.svg`, `icon-512.svg`) were intentionally preserved untouched in Phase 2 as required; rollout happens in Phases 3–4.
