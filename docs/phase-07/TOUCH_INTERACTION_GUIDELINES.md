# Phase 07 – Touch Interaction Guidelines & Ergonomics

**Date:** 2026-12-11  
**Scope:** Task 5 — Touch targets, spacing, swipe boundaries, scroll containment, sticky action bars, and tactile feedback for `95%` mobile users.

---

## 1. Touch Target & Spacing Standards

| Control Type | Minimum Size | Preferred Size | Adjacent Gap Minimum |
| :--- | :--- | :--- | :--- |
| **Primary CTAs** (`Select Shop`, `Add Part`, `Submit Enquiry`) | `44px` height | `48px` height (`w-full` on mobile) | `12px` |
| **Icon Buttons** (`Close ×`, `Menu`, `Filter`, `Swap`, `Remove`, `Copy`) | `44×44px` | `44×44px` (`size-11`) | `8px` |
| **Form Inputs & Selects** | `44px` height | `48px` height (`16px` font) | `16px` vertical gap |
| **Bottom Dock Nav Tabs** | `44×48px` hit box | Equal `1/4` width × `64px` height | `4px` |
| **Filter Chips & Category Pills** | `44px` height (with padding) | `44px` height × `px-3.5` | `8px` |
| **Checkbox / Radio / Switch Rows** | `44px` full-row clickable | `48–56px` row height | `8px` |

---

## 2. Swipe, Scroll & Bottom-Sheet Rules

1. **Bottom Sheet Interactions (`Vaul` / Radix Drawer):**
   - Opens smoothly up to `88dvh` with a visible `36×4px` drag handle at top.
   - **Scroll-Safe Dismiss:** Dragging down dismisses the sheet **only** when initiated on the header/handle OR when the scrollable list's `scrollTop === 0`. Users scrolling rapidly back up a 100-item CPU list will never accidentally close the sheet.
   - Uses `overscroll-behavior-y: contain` so sheet scrolling never leaks into or moves the background page.
2. **Horizontal Scroll Strips (`Category Tabs`, `Specs Chips`):**
   - Use `overflow-x-auto touch-pan-x snap-x` with subtle right-edge fade cue—never trapping vertical page scroll.
   - Zero mandatory swipe-only controls: every tab/item is also directly tappable.
3. **Sticky Action Bars & Clearance:**
   - **Builder Sticky Bar** (`Est. Load`, `Compatibility`, `Review / Enquire`) sits cleanly at `bottom-[calc(64px+env(safe-area-inset-bottom))]` above the mobile bottom dock (`z-30`), or replaces the dock during full-screen Review/Enquiry submission (`z-40`).
   - Page `<main>` automatically adds matching bottom padding (`pb-24` standard, `pb-40` in Builder) so the bottom-most card or footer link is **never** hidden behind sticky bars (eliminating NukePC `DEF-03` & `DEF-04`).
4. **Touch Feedback & Hover Isolation:**
   - Wrap hover styles in Tailwind `@media (hover: hover)` (default hover variant behavior or explicit `hover:` gated cleanly) so mobile taps never leave stuck hover borders.
   - Apply crisp press feedback (`active:scale-[0.98] transition-transform duration-100`, disabled under `prefers-reduced-motion`).
