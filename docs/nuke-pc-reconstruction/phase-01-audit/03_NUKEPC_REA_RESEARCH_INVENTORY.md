# 03 — NukePC REA Research Inventory

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Read-Only Research Audit  
**Source Directory:** [nukepc-reverse-engineering/](file:///d:/My%20Project/nukepc-reverse-engineering/) (**Strictly Read-Only**)

---

## 1. Complete Corpus Metrics

Direct filesystem verification across `d:\My Project\nukepc-reverse-engineering\` confirmed **318 total files** consuming **178,092,088 bytes (~169.84 MiB)**:

| File Type | Count | Primary Usage |
| :--- | ---: | :--- |
| `.png` | `117` | Multi-viewport screenshots (`1920`, `1440`, `1366`, `1024`, `768`, `430`, `390`, `375`), interactive state proofs, 3D powered-on capture |
| `.md` | `98` | Phase 0–12 engineering, visual, UX, functional, motion, backend, 3D, responsive, performance, asset, and reconstruction docs |
| `.js` | `84` | SHA-256-verified Next.js client/vendor chunks exported via REA `export_web_scripts` into `11_assets/` |
| `.json` | `15` | REA evidence bundles, script manifests, obligation ledgers, viewport metric captures |
| `.woff2` | `2` | Extracted font artifacts |
| `.webmanifest` | `1` | Captured PWA webmanifest |
| `.txt` | `1` | Root [structure.txt](file:///d:/My%20Project/nukepc-reverse-engineering/structure.txt) |
| **Total** | **318** | **Zero corrupted/unreadable documentation; complete Phase 0–12 archive** |

---

## 2. Folder-by-Folder Research Findings & Key Reusable Takeaways

### `00_project_setup/` — Tooling & Governance
- Read: [PROJECT_EXECUTION_PLAN.md](file:///d:/My%20Project/nukepc-reverse-engineering/00_project_setup/PROJECT_EXECUTION_PLAN.md), [REA_CAPABILITY_REPORT.md](file:///d:/My%20Project/nukepc-reverse-engineering/00_project_setup/REA_CAPABILITY_REPORT.md).
- Documents provenance discipline (`ev_*` REA bundles separated from `playwright-cli` & local static scans) and confirms why Windows App Control blocked `rea-windows-x64.node` native static analyzers while live CDP/Playwright/export tools succeeded.

### `01_website_discovery/` — Sitemap & Navigation Architecture
- Read: [COMPLETE_SITEMAP.md](file:///d:/My%20Project/nukepc-reverse-engineering/01_website_discovery/COMPLETE_SITEMAP.md), [ROUTE_INVENTORY.md](file:///d:/My%20Project/nukepc-reverse-engineering/01_website_discovery/ROUTE_INVENTORY.md), [NAVIGATION_STRUCTURE.md](file:///d:/My%20Project/nukepc-reverse-engineering/01_website_discovery/NAVIGATION_STRUCTURE.md).
- `120` discovered URLs (`71` verified in browser, `49` HTTP 200 public routes, `7` auth-protected redirects, `11` 404 legacy/API strings, `41` paginated accessory URLs).
- **Navigation Blueprint:** Sticky `65px`/`72px` header (`bg-rich-black/70` + `backdrop-blur-lg` after `65px` scroll), centered `650×48px` frosted glass pill bar with `Home`..`Gallery` (adapted for BuildMyRig to public non-priced customer journeys), bright white active capsule, and high-visibility orange right pill CTA.

### `02_visual_analysis/` — Visual Language, Colors, Typography & Assets
- Read: [BRAND_IDENTITY.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/BRAND_IDENTITY.md), [COLOUR_SYSTEM.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/COLOUR_SYSTEM.md), [TYPOGRAPHY.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/TYPOGRAPHY.md), [LAYOUT_SYSTEM.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/LAYOUT_SYSTEM.md), [COMPONENT_INVENTORY.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/COMPONENT_INVENTORY.md), [VISUAL_ASSET_REFERENCE.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/VISUAL_ASSET_REFERENCE.md), plus live PNG inspections ([home_section_1_y0.png](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/screenshots/home_section_1_y0.png), [home_mobile_390x844.png](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/screenshots/home_mobile_390x844.png)).
- **Core Palette:** Midnight Black (`--nk-midnight: #0b0b0b`, `#000000`), Warm Frost (`--nk-frost: #faf7f5`), Ember Orange (`--nk-orange: #f05123` / `#ff5123`, `--nk-orange-hover: #e14225`, `--nk-ember: #d23327`), Card light border tones, specular box shadows (`0 10px 35px rgba(255, 81, 35, .35)`).
- **Signature Geometry:** `.nk-cut` diagonal polygon bevels (`--nk-cut-y: calc(var(--nk-cut) * 0.5774)`), `.nk-halftone` `9×9px` radial orange matrix, `.nk-rule` gradient underlines, and organic white-paper / obsidian transitions (`curve.2ad5e379.svg`).
- **Typography Scale:** Display font `Fractul` / `fractul-variable` (`83.2px` hero H1 desktop, `0.13 × vw` mobile scale down to `48.75px` @ `375px`) paired with Swiss sans-serif `Neue Haas Grotesk` for crisp dense specs. *(Clean-room licensing rule applies for BuildMyRig font selection—use open/licensed geometric equivalents if Fractul/Neue Haas proprietary font files cannot be redistributed.)*

### `03_ux_analysis/` & `04_functionality/` — Journeys, PSU Utility & Conversion Architecture
- Read: [CUSTOM_PC_CUSTOMER_JOURNEY.md](file:///d:/My%20Project/nukepc-reverse-engineering/03_ux_analysis/CUSTOM_PC_CUSTOMER_JOURNEY.md), [CONVERSION_ANALYSIS.md](file:///d:/My%20Project/nukepc-reverse-engineering/03_ux_analysis/CONVERSION_ANALYSIS.md), [UX_FRICTION_AND_USABILITY.md](file:///d:/My%20Project/nukepc-reverse-engineering/03_ux_analysis/UX_FRICTION_AND_USABILITY.md) + Phase 4 subagent findings.
- **Standout UX Mechanisms to Adapt (Without Prices/NukePC Copy):**
  - Use-case discovery (`Explore PCs by What You Do`) with visual workload badges -> deep links straight into BuildMyRig's shop-scoped `/builder?purpose=...` or `/shops` discovery flow!
  - Guided minimal-chrome wizard ergonomics with explicit error prevention and clear state transitions.
  - Transparent interactive PSU calculator schematic with wattage rails, load bar, and hardware presets.
  - Multi-step Trust Proof narrative ("What Happens Next" / Verification process + Compatibility Confidence badges).

### `05_interactions/` & `08_3d_analysis/` — Motion & Interactive 3D Showcase
- Inspected via Phase 4–8 REA subagent + [evidence_3d_powered_on.png](file:///d:/My%20Project/nukepc-reverse-engineering/08_3d_analysis/evidence_3d_powered_on.png).
- **Motion Stack:** `GSAP 3.12.5` + native WAAPI + `71` CSS `@keyframes` (`pc-float`, `pf-sheen`, specular button hover lifts, accordion slides, conic ring `LOADING THE BUILD` loader).
- **On-Page 3D Viewer (`/` Section 5):** `670×714px` dark chamfered glassmorphic showcase (`Inside a Build`) using lazy Three.js loading triggered by `"Power on the build"`, paired with clickable `1–5` numbered hardware slots (CPU, RAM, Motherboard, GPU, PSU) that reveal crisp spec callouts beside the 3D rig.

### `09_responsive_analysis/` — Cross-Device Behavior & NukePC Defects NOT to Copy
- Read: [BREAKPOINT_ANALYSIS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/BREAKPOINT_ANALYSIS.md), [MOBILE_RESPONSIVENESS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/MOBILE_RESPONSIVENESS.md), [TABLET_RESPONSIVENESS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/TABLET_RESPONSIVENESS.md), [DESKTOP_RESPONSIVENESS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/DESKTOP_RESPONSIVENESS.md), [RESPONSIVE_DEFECTS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/RESPONSIVE_DEFECTS.md).
- **NukePC Strengths:** `0px` horizontal overflow (`375px`–`1920px`), `0.13 × vw` hero H1 fluidity, `48×48px+` bottom mobile dock with overhanging `+` FAB (`--mobile-nav-height: 104px`), horizontal swipeable filter chips on mobile.
- **Verified NukePC Defects We MUST Avoid Reproducing:**
  - `DEF-01` (**Tablet Nav Gap `640px–1099px`**): NukePC hides desktop nav `< 1100px` and mobile dock `>= 640px`, leaving tablet users stranded with a tiny `32×32px` avatar button. BuildMyRig MUST maintain full tablet drawer + dock/pill parity at `640px–1099px`.
  - `DEF-02` / `DEF-05` (**Sub-44px Tap Targets**): Avatar trigger (`32×32px`), pill chips (`30–32px`), carousel arrows (`28×28px`). BuildMyRig already enforces `>= 44×44px` (`min-h-11`) — preserve strictly.
  - `DEF-03` (**Floating FABs overlapping Product Cards on Mobile**): Do not overlap product card actions with unspaced floating WhatsApp/Call FABs.
  - **Empty Shell Pages (`/refund-policy`, `/terms-of-service`):** BuildMyRig already has real legal pages; keep them complete.
  - **Guest Auth Wall Without Context:** Always explain why login is required for saving/submitting enquiries while allowing full browsing & configuration previews.

### `06_technical_analysis/`, `07_backend_analysis/`, `10_performance_seo/`, `11_assets/`, `12_reconstruction/` — Known Conflicts & Research Gaps
Direct audit of the REA bundles surfaced several source-report caveats that downstream BuildMyRig phases must account for cleanly:
1. **Hash Deduplication Observation:** `rea_phase4_bundle.json`, `rea_phase5_bundle.json`, `rea_phase6_bundle.json`, `rea_phase7_bundle.json`, and `rea_phase8_bundle.json` share an identical SHA-256 hash (`12ACF374...`), indicating boundary snapshots were reused across those phases.
2. **Script Attribution Conflict:** Chunk `5651de16` was noted in one report as Three.js vs OpenReplay tracker in static scans; Three.js `r186` exists distinctly in the 3D bundle.
3. **3D Compression Clarification:** Verify GLB loader needs cleanly (Draco vs Meshopt) when loading real `.glb` models, or keep procedural + clean GLTF/Draco progressive loader isolated to client dynamic chunks.
4. **CLS `0.369` & Legacy 403 Asset:** Do NOT mimic NukePC's unmeasured hero image shift or `/assets/` unoptimized img mime issues—enforce explicit aspect ratios and `next/image` dimensions to preserve BuildMyRig's verified `CLS = 0`.
5. **Uninspected Authenticated NukePC Routes (`unk_7995e7`):** `/quote` and `/quote/my-configurations` remained uninspected behind NukePC's login wall. For those workflows, BuildMyRig relies on its own richer multi-vendor builder, compatibility engine, and customer portal design rules rather than guessing hidden NukePC DOM.
