# 01 — NukePC Homepage Visual & Structural Evidence

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04 — Homepage Reconstruction, Storytelling Cadence, Original Visual Assets & Section Design  
**Status:** Verified Against NukePC REA

---

## 1. Source Evidence Inspected Directly

All visual structure decisions on `BuildMyRig` `/` trace directly to NukePC reverse-engineering artifacts inside `d:\My Project\nukepc-reverse-engineering\`:

- `02_visual_analysis/PAGE_VISUAL_BREAKDOWN.md`
- `12_reconstruction/PAGE_BY_PAGE_DEVELOPMENT_PLAN.md`
- Inspected PNG captures:
  - `02_visual_analysis/screenshots/home_section_1_y0.png` (Hero desktop `1440x900`)
  - `02_visual_analysis/screenshots/home_mobile_390x844.png` (Mobile `390x844` hero + bottom dock)
  - `02_visual_analysis/screenshots/home_section_2_y836.png` ("Explore by What You Do" workload showcase)
  - `02_visual_analysis/screenshots/home_section_3_y1536.png` ("After Your Configuration Is Sent" 5-column trust process panel)
  - `02_visual_analysis/screenshots/home_section_5_y2786.png` ("Inside a NukePC" 2-column 3D preview & 5-slot inspection list)
  - `02_visual_analysis/screenshots/home_section_8_y5094.png` ("How It Works ->" Warm Frost chamfered graphic + 5-step stacked accordion)
  - `02_visual_analysis/screenshots/home_section_10_y7081.png` ("FAQ" Warm Frost 4:8 split left-accented accordion container)
  - `02_visual_analysis/screenshots/home_footer_1440x900.png` (Obsidian 4-zone dark footer with dot-matrix depth)

---

## 2. Structural Translation & Brand-Integrity Rules Applied

| NukePC Homepage Band | NukePC Polarity | BuildMyRig Reconstructed Band | Integrity & Adaptation Decision |
| --- | --- | --- | --- |
| Section 1 Hero | Obsidian `#0b0b0b` | `HomeHero` (`bg-obsidian`) | Adapted headline to preserve `Build Your Custom PC with Verified Local Shops`; replaced NukePC founder photo + paid `Priority - Rs.299` pill with clean-room PC tower studio render, `/shops` CTA pill, and `#home-component-search` (`Search Platform`). |
| Section 2 Workload Strip | Pitch Black `#000000` | `HomeWorkloadExplorer` (`bg-obsidian-black`) | Mapped 6 verified specialized `PC_BUILD_PURPOSES` (`Gaming`, `Streaming`, `Video Editing`, `3D Rendering`, `Programming & Dev`, `Office & Productivity`) instead of inventing unverified use cases. |
| Section 3 What Happens Next | Obsidian Dark | `HomeShopTrustSection` (`bg-obsidian`) | Replaced retail-warranty claims with 5 factual BuildMyRig verification stages plus live approved shops from `listPublicApprovedShops`. |
| Section 5 Inside a NukePC | Obsidian Dark | `HomeVisualizerSection` (`bg-obsidian`) | Rebuilt 2-column square showcase + `01..05` slot specs and preserved explicit `[data-phase5-3d-slot="homepage-showcase"]` mount boundary linking directly to `/visualizer` without pulling GSAP/Three.js ahead of Phase 5. |
| Section 8 How It Works | Warm Frost `#faf7f5` | `HomeHowItWorksSection` (`bg-frost dark:bg-obsidian-panel`) | Reconstructed left `.nk-cut-lg` exploded hardware stage + right `01.`–`05.` accessible accordion matching BuildMyRig's real shop, builder, compatibility, 3D, and WhatsApp steps. |
| Section 10 FAQ | Warm Frost `#faf7f5` | `HomeFaqSection` (`bg-frost dark:bg-obsidian-panel`) | Reconstructed 4:8 split layout with `.nk-rule`, `.nk-cut` primary CTA, left active border rail, and honest answers on pricing privacy, compatibility, and WhatsApp Click-to-Chat. |
| Footer | Obsidian `#0b0b0b` | `CustomerFooter` (`bg-obsidian`) | Used `logoVariant="svg-dark"`, `.nk-halftone-fade`, valid platform/account/shop/legal links, zero invented contacts, and `pb-36` mobile dock clearance. |
