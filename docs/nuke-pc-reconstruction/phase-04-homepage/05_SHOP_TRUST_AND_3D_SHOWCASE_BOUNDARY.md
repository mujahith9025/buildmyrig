# 05 — Shop Trust Process & 3D Showcase Boundary Specification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Section 03 — `HomeShopTrustSection` (`src/components/customer/home/home-shop-trust.tsx`)

- **Five-Column Architectural Divider Strip:** Communicates BuildMyRig's real verified process cleanly (`Stage 01 Admin-Approved Stores`, `Stage 02 Shop-Specific Availability`, `Stage 03 Honest Fit Feedback`, `Stage 04 Zero Public Price Guesswork`, `Stage 05 Tracked WhatsApp Enquiries`).
- **Database Integration:** Server-side `page.tsx` queries `listPublicApprovedShops({ fulfillment: "ALL", sort: "name_asc", page: 1, pageSize: 4 })`.
  - When approved shops exist, renders up to 4 cards with verified `Approved` badge, shop name, city/state location, and stocked catalog part count linking to `/shops/[slug]`.
  - When no approved shops are seeded locally (e.g., fresh environment), falls back gracefully to a clean shop discovery callout linking to `/shops` with zero placeholder/invented shop names, ratings, or SLAs.

---

## 2. Section 04 — `HomeVisualizerSection` (`src/components/customer/home/home-visualizer-section.tsx`)

- **Phase 5 Separation Boundary:** Reconstructs the exact 2-column square left stage + right 5-slot hardware overview seen in NukePC Section 5 without loading GSAP, adding scroll-scrubbing libraries, or re-architecting the Three.js scene prematurely.
- Exposes explicit `[data-phase5-3d-slot="homepage-showcase"]` attribute on the dark `.nk-halftone` stage container for deterministic Phase 5 interactive hotspot/canvas enhancement.
- Central accessible `<Link href="/visualizer">` Ember orb (`Launch 3D View` + `Interactive 3D · Press to Explore`) plus bottom CTAs (`Open 3D Build Visualizer`, `Configure Hardware`) connect seamlessly to existing interactive routes.
- Paired 5-item specification list covers `01 Processor (CPU)`, `02 Memory (RAM)`, `03 Motherboard & Storage`, `04 Graphics Card (GPU)`, and `05 Power Supply (SMPS)`.
