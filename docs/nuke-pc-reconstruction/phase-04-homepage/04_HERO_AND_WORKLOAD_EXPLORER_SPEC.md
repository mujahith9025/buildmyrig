# 04 — Hero & Workload Explorer Specifications

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Section 01 — `HomeHero` (`src/components/customer/home/home-hero.tsx`)

- **Typography & Headings:** Single `<h1>` (`#home-hero-heading`) rendering `"Build Your Custom PC"` at display scale (`4.15rem` desktop / `2.25rem` mobile) paired directly inside `<h1>` with `"with Verified Local Shops"` so existing semantic `h1Count === 1` and Phase 36 `CUS-E2E-01` heading assertions pass cleanly.
- **Action Hierarchy:**
  1. Primary CTA (`<Link href="/builder">`): Accessible Ember Orange `#bf3710` background (`--color-ember`, `>= 5.6:1` white contrast) + white circular `ArrowUpRight` badge (`min-h-12` touch target) + warm ambient glow halo.
  2. Secondary CTA (`<Link href="/shops">`): Translucent Obsidian surface outlined in Ember Orange (`Browse Approved Shops`) routing to verified shop discovery.
  3. Inline Global Platform Search (`<form action="/search" method="get">`): Retains `#home-component-search` (`text-base` `16px` mobile preventing iOS Safari auto-zoom) and `"Search Platform"` submit button.
- **Right Visual Stage:** Studio custom dual-chamber PC tower (`hero-pc-tower.jpg`, `1024x1024`, `priority`) framed inside ambient warm glow.

---

## 2. Section 02 — `HomeWorkloadExplorer` (`src/components/customer/home/home-workload-explorer.tsx`)

- Dynamically reflects active database category count from `listCategories({ includeInactive: false })` without throwing when offline/unconfigured.
- Features all six specialized `PC_BUILD_PURPOSE_LABELS` entries (`GAMING`, `STREAMING`, `VIDEO_EDITING`, `RENDERING_3D`, `PROGRAMMING_DEV`, `OFFICE_PRODUCTIVITY`) in a 6-column desktop (`lg:grid-cols-6`), 3-column tablet (`md:grid-cols-3`), and 1–2 column mobile responsive grid.
- Direct secondary entry links route to `/components` ("Browse Full Component Catalogue") and `/compare` ("Compare Specifications").
- Zero prices, fake discounts, or unverified FPS guarantees appear anywhere.
