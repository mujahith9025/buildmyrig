# Phase 07 – Mobile-First Strategy (`95%` Mobile Target)

**Document Version:** 1.0 (Phase 07 Specification)  
**Date:** 2026-12-11  
**Project:** BuildMyRig — Mobile-First Multi-Vendor Custom PC Builder Platform  
**Primary Constraint:** ~95% of expected users access BuildMyRig on mobile phones; desktop is secondary.

---

## 1. Core Mobile-First Engineering Principles

1. **Design & Code Mobile First (`min-width` Cascade):**
   - Base CSS classes target `320px–430px` single-column mobile viewports **first**; tablet (`md: 768px`) and desktop (`lg: 1024px`, `xl: 1280px`) layouts are added strictly as progressive enhancements (`min-width` media queries).
   - Never build a multi-column desktop page or wide data table and shrink it afterward.
2. **One-Handed Thumb-Zone Ergonomics:**
   - Primary customer navigation (`Shops`, `Builder`, `My Builds`, `Enquiries`) and the Sticky Builder Summary Bar sit in the **bottom third** of the viewport (`64px` dock + safe-area padding), easily reachable with one thumb.
   - Frequent selection tasks (picking/replacing a CPU, Motherboard, GPU, or applying filters) open in **Bottom Sheets** (`max-h-[88dvh]`) anchored to the bottom of the screen rather than distant top dropdowns.
3. **Mobile Network & CPU Discipline (Indian 4G/Throttled Devices):**
   - Zero P0 3D/WebGL payloads (`Three.js`/`GLB` deferred to `P2` opt-in).
   - Maximum `3` self-hosted WOFF2 fonts (`Inter`, `Space Grotesk`, `JetBrains Mono`).
   - Paginated component drawers (`20–24` items/page + debounced search) and sized `WebP` thumbnails (`next/image`) to hit `LCP <= 2.5s`, `INP <= 200ms`, and `CLS <= 0.05` on mid-tier Android/iOS phones.
4. **Explicit Remediation of NukePC Phase 01 Mobile/Tablet Defects:**
   - **Fixes `DEF-01` (Tablet Nav Dead Zone `640–1099px`):** Explicit `>= 44×44px` drawer menu visible until desktop top nav activates at `1024px`.
   - **Fixes `DEF-02` & `DEF-05` (Sub-44px Tap Targets):** Every interactive button, chip, tab, avatar, and arrow is `>= 44×44px`.
   - **Fixes `DEF-03` & `DEF-04` (FAB Card Overlaps & Edge Clipping):** Zero floating Call/WhatsApp circles colliding with cards; safe `env(safe-area-inset-bottom)` padding + dynamic `pb-24`/`pb-36` scroll clearance.
   - **Fixes `DEF-06` (Title Truncation) & `DEF-10` (Closed Offscreen Drawer Layout):** Clean 2-line wrapping on mobile cards and `inert`/unmounted closed drawers (`0px` horizontal overflow).
