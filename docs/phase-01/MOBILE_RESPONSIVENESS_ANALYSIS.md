# Phase 01 – Mobile Responsiveness Analysis (95% Mobile Target)

**Audit Date:** 2026-12-11  
**Sources:** `09_responsive_analysis/*`, `10_performance_seo/CORE_WEB_VITALS.md`, `ACCESSIBILITY_AUDIT.md`, plus direct visual inspection of mobile/tablet screenshots (`home_390x844.png`, `build_modal_390x844.png`, `prebuild_390x844.png`, `prebuild_detail_390x844.png`, `accessories_390x844.png`, `psu_calc_375x812.png`, `enquiry_375x812.png`, `home_768x1024.png`, `p5_mobile_filter_sheet.png`).

---

## 1. Breakpoint System & Audited Viewport Matrix

NukePC uses an 8-tier Tailwind `v3.4.3` breakpoint system (`09_responsive_analysis/BREAKPOINT_ANALYSIS.md`) with **`0px` horizontal overflow** (`scrollWidth === innerWidth`) across all 8 tested viewports:

| Breakpoint / Viewport | Dimensions | Header / Nav Behavior | Grid & Section Behavior | Key Findings & Defects |
| :--- | :--- | :--- | :--- | :--- |
| **`xs` (Custom)** | `350px+` | Dock typography/gaps shrink (`8px → 9.5px`) | Ultra-compact phone scaling | Tight clearance near bottom edge (`DEF-04`). |
| **`375×812`** | Compact Phone | `65px` sticky top bar (`48px` on `/enquiry`), `mnav-dock` visible (`sm:hidden`) | 1-col stacked cards; 3D section `display: none` | `Account menu` `32×32` (`DEF-02`), FAB overlap (`DEF-03`), PSU title truncation (`DEF-06`). |
| **`2xs` / `390×844`** | Standard Phone | `65px` top bar + bottom `mnav-dock` (`104px` pad) + Phone & WhatsApp FABs | 1-col catalog, 2×3 `+ BUILD NOW` modal grid, horizontal `touch-pan-x` filter chips | Closed drawer stays in DOM layout off-screen (`DEF-10`); FABs cover product card arrow (`DEF-03`). |
| **`430×932`** | Large Phone | Same as `390×844` | 1-col catalog; hero `h1` scales to `55.9px` (`13vw`) | 3D showcase still hidden (`< 768px`, `DEF-07`). |
| **`sm` (`640px`)** | Phone → Tablet boundary | **`mnav-dock` hides (`sm:hidden`)**, WhatsApp FAB switches on (`sm:flex`) | Tablet layout starts | **Beginning of Tablet Nav Dead Zone (`640px–1099px`).** |
| **`md` / `768×1024`** | Tablet Portrait | Top bar `65px` with **ONLY logo + `32×32` avatar** (`0` nav links, no Login button) | 2-col grids (`/prebuild`, `/accessories`), 2-col PSU inputs, **3D section activates (`md:flex`)** | **`DEF-01` High:** No navigation menu visible; `/prebuild/[slug]` stays single-col. |
| **`1024×768`** (`< `lg`: `1030px`) | Tablet Landscape | Still `< lg: 1030px` and `< 2lg: 1100px` → **NO center nav pill, NO Login, NO dock** | Hero renders vertical tablet stack instead of 2-col desktop | Custom `+6px` `lg: 1030px` leaves iPad Landscape in dead zone (`DEF-01`). |
| **`2lg` (`1100px`)** | Small Desktop | Center floating pill `<nav>` + `Login` appear (`hidden 2lg:flex`); avatar hides | Desktop header active | Delayed chunk hydration flashes empty space or pulse skeleton (`DEF-09`). |
| **`xl` / `1366×768` & `1440×900`** | Laptop / Desktop | Header steps `65px → 72px` (`--nav-h`); `.!container` max `1280px` | `248px` sticky sidebar + 3-col catalog; `518px/518px` PDP split; `4`-col gallery; `448px` footer | `pubg.png` aspect distortion (`DEF-08`); `CLS: 0.369` on `/prebuild/blue-pill-pc-2.0`. |
| **`2xl` / `1920×1080`** | Full HD Desktop | Header `72px`; `.!container` expands to `1536px` | Wide 3–4 col grids | `pubg.png` squished (`DEF-08`). |

---

## 2. Mobile Screen-by-Screen Structure (Visually Verified)

1. **Mobile Homepage (`home_390x844.png`):**
   - **Top Bar (`65px`):** `NUKEPC` logo left + `32×32px` circular `Account menu` avatar right.
   - **Above-the-Fold Hero:** Fluid `13vw` headline (`50.7px`), short body copy, side-by-side `Build Now` and `Priority - Rs.299` pill CTAs, founder + PC rig photo with radial glow.
   - **Sections Below Hero:** Stacked Use-Case cards (`#get-quote-mobile`), 5-step process strip, horizontal/stacked prebuilds, App showcase, YouTube embeds, How It Works, Customer Journey storyboard, FAQ, and `1,133px` stacked footer. (3D section omitted `< 768px`.)
2. **Mobile Bottom Dock & Intent Sheet (`mnav-dock` + `build_modal_390x844.png`):**
   - Fixed glass capsule at viewport bottom (`Pre-Builds`, `Support`, overhanging `66×66px` `+ BUILD NOW` FAB; expands to 5 items with `My Orders` & `My Config` when signed in).
   - Tapping `+` morphs it into a `CLOSE` (`×`) ring and opens a **2-column × 3-row** visual card grid (`What will you use it for?`) for instant mobile start.
3. **Mobile Catalog & Filter Toolbar (`prebuild_390x844.png`, `accessories_390x844.png`, `p5_mobile_filter_sheet.png`):**
   - Full-width Search input → 50/50 split **`Filters`** drawer button + **`Sort`** `<select>` → horizontally scrollable **`touch-pan-x` category chip strip** → 1-column cards.
   - **Visual Overlap Defect (`DEF-03`):** Directly visible in `prebuild_390x844.png` & `accessories_390x844.png`: the bottom-right Phone (`48×48`) and WhatsApp (`48×48`) FABs sit directly over the first product card's bottom-right CTA/price area!
4. **Mobile PDP (`prebuild_detail_390x844.png`):**
   - Stacks image gallery above title, warranty/purchase pills, `Customize this build` toggle + chip selectors, `Add to Cart →`, 6 spec cards, benchmarks, FAQs, upsell carousel, and reviews. (Screenshot also captured the full mobile skeleton shimmer state.)
5. **Mobile PSU Calculator (`psu_calc_375x812.png`):**
   - Vertical stack: Hero → horizontal `Popular Build` cards (`Check power` / `Buy`) → `Choose a processor` banner → `Processor` (`All | AMD | Intel` pills + search input) → `Graphics card` → collapsible accordions → summary panel.
6. **Mobile Enquiry Wizard (`enquiry_375x812.png`):**
   - Clean `48px` logo-only header (no footer/dock), `STEP 1 OF 3` + `33% complete` orange progress bar, full-width stacked radio cards with large tap area, and full-width sticky bottom `Next` button.

---

## 3. Mobile Performance & Usability Bottlenecks

- **Mobile Lab CWV (`/` @ `390×844`, 4× CPU throttle):** `INP: 424ms` (Needs Improvement `> 200ms`), `TBT: 6,080ms` (`33` long tasks, `7,041ms` CDP Script, `7,507ms` Layout+Style), `TTFB: 4,840ms` (`CORE_WEB_VITALS.md`, `PERFORMANCE_AUDIT.md`).
- **Touch-Target Failures (`DEF-02`, `DEF-05`):**
  - `Account menu` avatar: `32×32px` (`< 44×44px`).
  - Storyboard tabs: `33–39×28px`; Category/Blog/Gallery chips: `30–32px` height; Promo carousel arrows: `28×28px`, dots: `16×24px`; PSU action buttons: `108×38px`.

---

## 4. Mandatory Mobile-First Design Rules for BuildMyRig (95% Mobile Audience)

1. **Eliminate the `640px–1099px` Tablet Nav Dead Zone (`DEF-01`):** Provide an explicit `>= 44×44px` menu drawer button or responsive top nav across all tablet widths, and align `lg` to standard `1024px`.
2. **Eliminate FAB Overlap (`DEF-03`, `DEF-04`):** Do **not** stack floating Phone + WhatsApp circles over product cards or sticky checkout/enquiry bars. Integrate WhatsApp into the build summary CTA / header support sheet or dock-aware spacing with `>= 16px` safe-area clearance (`env(safe-area-inset-bottom)`).
3. **Enforce `>= 44×44px` (48px Preferred) Touch Targets Everywhere:** Every category chip, slot selector, radio card, carousel button, pagination control, and icon button must meet `44×44px` minimum tap area.
4. **Sticky Bottom Primary Action Bar for Mobile Builder:** Show live compatibility status (`Compatible` / `1 Issue`), selected slot count (`5 / 8 parts`), total estimated wattage (`520 W`), and sticky `Save Build` / `Send Enquiry` CTA—with **zero prices displayed**.
5. **Bottom-Sheet Pickers Instead of Deep Page Scrolls:** Selecting a Shop or choosing/swapping a CPU/GPU/Motherboard/RAM/Case on mobile should open a fast searchable bottom sheet (`Filters` + `Compatibility Match` filter + `In Stock at <Shop>` badge).
6. **Lightweight Mobile 3D / Visual Strategy:** Keep heavy Three.js/GLB assets off initial mobile paint (lazy-load only on explicit `"View in 3D"` user tap with low-poly Meshopt GLB + baked AO, or crisp 2D schematic/spec preview on constrained devices) to keep mobile `INP < 200ms` and `TBT < 200ms`.
7. **Zero Unresized Media or `.ttf` Font Stampede:** Serve `next/image` responsive `srcset` with fixed aspect-ratio boxes (`CLS < 0.05`) and `<= 3` WOFF2 font files.
