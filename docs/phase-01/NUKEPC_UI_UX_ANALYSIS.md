# Phase 01 – NukePC UI/UX Analysis & BuildMyRig Design Inspiration

**Audit Date:** 2026-12-11  
**Sources:** `02_visual_analysis/*`, `05_interactions/*`, `08_3d_analysis/*`, `10_performance_seo/ACCESSIBILITY_AUDIT.md`, `11_assets/*`, `12_reconstruction/DESIGN_SYSTEM_IMPLEMENTATION.md`

---

## 1. Visual Design System & Polarity Architecture

- **Alternating Dark/Frost Polarity:**
  - **Dark Editorial Canvas:** `--nk-midnight` (`#0b0b0b`) & `#000000`, elevated dark cards (`#141414`, `rgba(255,255,255,0.04)`), `--nk-graphite` (`#1d1e23`), `--nk-gunmetal` (`#2e2f33`), ink `--nk-frost` (`#faf7f5`). Used on Hero, Use-Case selector, 3D Showcase, Journey storyboard, `/about`, `/gallery`, `/power-supply-calculator` top console, and Footer.
  - **Light Catalog & Utility Canvas:** `--nk-frost` (`#faf7f5`) & `#ffffff`, hairline `rgba(11,11,11,0.09)` borders, `--nk-ash` (`#d0d0ce`) input borders, ink `#0b0b0b`. Used on `/prebuild`, `/accessories`, PDPs, `/enquiry`, `/faq`, `/blog`, and Homepage Sections 8 & 10 (transitioned via `curve.svg` wedge).
  - **Legacy Outlier:** `/contact-us` uses `#ffffff` + `Bebas Neue` + Tailwind `green-600`/`emerald-600` (`2.09:1` contrast defect).
- **Brand Accent & WCAG 2.1 AA Contrast Defects:**
  - `.nk-brand` defines `--nk-orange: #f05123` (`hover #e14225`, `--nk-ember #d23327`), while Tailwind fallback buttons (`Build Now`, `Login`, `Next`) evaluate to `#ff5123` (`rgb(255, 81, 35)`).
  - **Critical Accessibility Defects (`ACCESSIBILITY_AUDIT.md`):**
    - White text on `#ff5123` / `#f05123` yields **`3.25–3.33:1`** (fails WCAG 2.1 AA `4.5:1`).
    - `/contact-us` green on `#f5f5f5`: **`2.09:1`**.
    - Gray muted text (`#9ca3af` on `#fff`): **`2.54:1`**; `rgba(10,10,10,0.4)` on `#fff`: **`2.71:1`**; `rgba(10,10,10,0.5)` labels: **`3.68–3.71:1`**; footer `h4` (`rgba(250,247,245,0.45)` on `#0b0b0b`): **`4.30:1`**.
    - **BuildMyRig Fix:** Use dark ink `#0b0b0b` on bright orange (`6.1:1`) or darken primary button fill (`>= 4.5:1` with white ink), and raise muted text tokens to `#595858` (light) and `rgba(250,247,245,0.75)` (dark).
- **Typography & Preload Issues:**
  - NukePC pairs `Fractul` / `fractul-variable` (display) with `Neue Haas Grotesk` (`.ttf`) and `Bebas Neue` / `Dawning of a New Day`.
  - Fluid scaling (`1440px` → `390px`): Hero `h1` `83.2px → 50.7px` (`13vw`), light `h2` `60px`, body `16px` (`1rem`), `.nk-eyebrow`/`.nk-chip` `11px` uppercase (`0.16em` tracking), `tabular-nums` `.nk-num` for numeric telemetry.
  - **Preload Defect:** `<head>` emits 23–28 `<link rel="preload">` tags including `18` legacy `.ttf` files (`~674 KB`) + Typekit CSS. **BuildMyRig must load <= 3 self-hosted WOFF2 fonts** (`next/font`).
- **Signature Geometry (`.nk-cut`) & Layout:**
  - `.nk-cut` bevels top-left and bottom-right corners at `30°` (`--nk-cut-y: calc(var(--nk-cut) * 0.5774)`, scale `5px`–`40px`).
  - Container max-width `1280px` (`1536px` at `2xl`), catalog `248px` sticky sidebar + `3`-col grid (`4`-col gallery, `50/50` `100vh` auth split).

---

## 2. UI Components, States & Interaction Patterns

| Pattern | NukePC Implementation | Assessment for BuildMyRig |
| :--- | :--- | :--- |
| **Navigation** | Desktop `650×48px` floating glass pill (`7` links, 0 dropdowns); Mobile `mnav-dock` with overhanging `+` FAB; broken `640–1099px` tablet zone. | **Adopt & Fix:** Keep crisp mobile bottom dock (`Pre-Builds` / `Catalog`, `Build Now`, `My Builds`, `Enquiries` / `Profile`) + add explicit `>= 44×44px` tablet/mobile drawer menu across `640–1099px`. |
| **Product Selectors & Customizer** | Skewed `.purpose-card` use-case selector; `CustomizeToggle` CSS grid accordion (`grid-rows-[0fr↔1fr]`, `inert` + `aria-hidden`); chip radios (`8GB`/`16GB`, `1x`/`2x`); searchable CPU/GPU comboboxes with brand filter pills. | **Adopt & Extend:** Use clean step/category cards + inline/bottom-sheet part selector drawers with **zero price tags**, showing compatibility badges (`Socket Match`, `DDR5`, `Fits Case`) instead of `MRP`/`Save ₹`. |
| **Forms & Modals** | `.nk-input` (`48px` height, `#d0d0ce`, `#f05123` focus ring, `--nk-ember` invalid + `.pf-shake`); `inert`-locked multi-step `/enquiry` & `/sign-up`; 6-digit OTP modal w/ countdown; PDP image lightbox (`↗`). | **Adopt & Fix:** Add explicit `<label>`/`aria-label` on all inputs (fixing `/sign-in` & `/blog` label gaps) and visible focus outlines; enable **profile autofill** on customer enquiry forms. |
| **Drawers, Tabs & Dropdowns** | Swipe-to-dismiss Cart Drawer (`10px` threshold); mobile Filter bottom sheet; `Videos\|Shorts`, `Gallery\|Wallpapers`, `Website\|WhatsApp` tabs; `ListingSearch` `<mark>` combobox (`ArrowUp/Down/Enter`); native `<select>` sort. | **Adopt:** Bottom-sheet filters & part pickers are ideal for 95% mobile usage; keep `<mark>` instant search suggestions. |
| **Loading, Empty & Error States** | Hero `%` loader, conic spinner (`LOADING THE BUILD`), button `<Spinner>`, `.config-progress` shimmer, dashed empty filter state + `Clear filters`, `react-hot-toast` (`.pf-rise`/`.pf-sink`), `cpu.png` image fallback. | **Adopt:** Ensure every async action (shop stock check, compatibility check, enquiry submission) shows crisp inline skeletons/spinners and actionable empty states. |
| **Animations & 3D** | Hero CSS stagger (`720ms`), GSAP ScrollTrigger `once: true` reveals (`0.9s`), WAAPI fly-to-cart, `71` CSS `@keyframes`, `11` `prefers-reduced-motion` guards; Three.js `r186` 5-chapter showcase (`>= 768px`, `GTAOPass` D3D11 warning bug). | **Adopt Selectively:** Keep GPU CSS micro-interactions + `prefers-reduced-motion`; replace `GTAOPass` with baked AO + `EXT_meshopt_compression`; ensure mobile gets fast spec/2D fallback or lightweight on-demand 3D toggle. |

---

## 3. Asset & IP Boundary (What Cannot vs. Can Be Used)

- **Strictly Prohibited (Must Create Original Assets for BuildMyRig):**
  - All NukePC trademarks/logos (`NukePC-*.svg/png`), favicon, app icons, `/screenshot/*.png`, and marketing/SEO copy (*"Power Your Journey"*, *"We Build People BEFORE We Build PCs"*).
  - All founder/testimonial/customer photos (`hero.png`, `nanda-cutout.png`, celebrity portraits, `gallery/thumbnails/*.webp`, `banners/*.webp`, `blog/*.webp`).
  - Commercial fonts `Neue Haas Grotesk` (`.ttf`) and `Fractul` / Typekit `xoz1rok`.
  - Proprietary 3D model `nukepc-build-v2.glb` and embedded ROG/NukePC textures.
  - Trademarked game/software logos (`42+` badges) and YouTube embeds.
- **Permitted / Recreable Patterns:**
  - Architectural UX patterns (bottom dock, chamfered/geometric dark+frost aesthetic, stepper layouts, PSU schematic SVG concept).
  - SIL OFL 1.1 fonts (`Bebas Neue`, `Dawning of a New Day` in `11_assets/permitted_open_assets/fonts_ofl/`, plus Google Fonts like `Inter`, `Plus Jakarta Sans`, `Space Grotesk`) and MIT `lucide-react` icons.
