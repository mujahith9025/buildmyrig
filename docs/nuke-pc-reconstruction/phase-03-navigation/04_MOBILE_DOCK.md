# 04 — Mobile Floating Bottom Dock (`< 640px`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 03 — Mobile Dock & Thumb-Zone CTA Specification  
**Primary Component:** [customer-mobile-dock.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-mobile-dock.tsx)

---

## 1. Visual Structure & `+ BUILD NOW` Primary CTA

Rendered strictly below `640px` (`sm:hidden`, covering `320×568` through `639px`):
- **4+1 Symmetrical Thumb Grid:** Framed inside a floating translucent obsidian glass bar (`rounded-2xl border border-[rgb(250_247_245/0.16)] bg-[rgb(11_11_11/0.94)] backdrop-blur-md shadow-[var(--shadow-nav)]`):
  - Left: `Shops` (`/shops`), `Parts` (`/components`)
  - Center Overhanging FAB: Raised circular glowing Ember Orange `+` icon (`h-12 w-12 -mt-5 border-2 border-[#0b0b0b] bg-[#ff6a3d] text-[#0b0b0b] shadow-[var(--shadow-brand-glow)]`) + crisp uppercase **`BUILD NOW`** label (`#ff6a3d` default / `#faf7f5` active) routing directly to `/builder` (`aria-label="Build Now — Open PC Builder"`).
  - Right: `Builds` (`/my-builds`), `Enquiries` (`/my-enquiries`)
- **Touch Target Guarantee:** Every link inside `nav[aria-label="Bottom customer navigation"]` enforces `min-h-12 min-w-11` (`>= 48px` height x `44px+` width) with `touch-action: manipulation`, validated even on `320×568` viewports.

---

## 2. Positioning, Safe Areas & Non-Obstruction

- **Safe-Area Handling:** Outer container applies `pb-[max(0.625rem,env(safe-area-inset-bottom))]` and `px-2.5` with `pointer-events-none` on the backdrop wrapper (`pointer-events-auto` restricted to `<nav>`) so underlying content beside rounded edges stays clickable.
- **No Edge Cramping (`DEF-04` Resolved):** Unlike NukePC where `"BUILD NOW"` sat ~2px above the bottom viewport bezel, BuildMyRig reserves comfortable bottom clearance inside the dock padding (`pb-1`).
- **Scroll & Content Clearance:** Stays anchored cleanly during vertical scroll without jitter; [customer-footer.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-footer.tsx) reserves `pb-28 sm:pb-8` bottom spacing and [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css) applies `scroll-padding-bottom: 6rem` (`<= 639px`) so keyboard focus and footer links remain unobscured above the dock.
