# 03 — Desktop Floating Pill Navigation (`>= 1100px`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 03 — Desktop Navigation Specification  
**Primary Component:** [customer-header.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-header.tsx)

---

## 1. Visual Structure & Spatial Balance

Triggered exclusively at `min-[1100px]:flex` across `1100×800`, `1280×800`, `1440×900`, `1600×900`, and `1920×1080` (`max-w-[1440px]`, height `72px` matching NukePC REA `--nav-h`):
- **Left Zone:** BuildMyRig SVG wordmark (`/brand/buildmyrig-wordmark-dark.svg`, `157×32px`).
- **Center Frosted Glass Pill:** `rounded-full border border-[rgb(250_247_245/0.16)] bg-[rgb(250_247_245/0.07)] p-1 backdrop-blur-md shadow-[var(--shadow-nav)]` holding 7 concise route links (`Home`, `Shops`, `Catalogue`, `3D View`, `Compare`, `My Builds`, `Enquiries`).
- **Right Action Cluster:** Compact circular dark-glass `GlobalSearchBar` (`Ctrl+K`), `NotificationBell`, `ThemeToggle`, prominent Ember Orange **`+ Build Now`** pill CTA (`bg-[#ff6a3d] text-[#0b0b0b]`, `--shadow-brand-glow`, linking `/builder`), and `Account` capsule (`/account`, collapsing gracefully to icon at `1100px–1279px` and expanding label at `>=1280px` so zero links crowd or wrap at exact `1100px`).

---

## 2. Sticky Scroll Behavior & Dual-Theme Contrast

- **Sticky Scroll State:** Passive `scroll` listener toggles frosted translucency (`bg-[rgb(11_11_11/0.94)] backdrop-blur-md shadow-[var(--shadow-nav)]`) past `24px` without changing header height (`0px` CLS across all measured routes).
- **Theme Compatibility:** Preserves NukePC's dark-glass top bar silhouette consistently across both **Warm Frost** (`#faf7f5` canvas below) and **Obsidian Dark** (`#0b0b0b` canvas below) modes, guaranteeing `18.45:1` contrast on active white pill links (`#0b0b0b` on `#faf7f5`), `>13:1` contrast on inactive pill items, and `6.92:1` contrast on the `#ff6a3d` `+ Build Now` CTA in both application themes.
- **Semantic Interaction States:** Real `<Link>` elements for all destinations (`aria-current="page"` on active item) and `<button>` elements for Search/Theme/Drawer actions, with explicit `:focus-visible` ring contrast (`>= 3:1`).
