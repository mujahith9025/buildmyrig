# Phase 01 – NukePC Website Page & Section Inventory

**Audit Date:** 2026-12-11  
**Sources:** `01_website_discovery/*`, `02_visual_analysis/PAGE_VISUAL_BREAKDOWN.md`, `09_responsive_analysis/*`, `10_performance_seo/SEO_AUDIT.md`

---

## 1. Discovery Totals

- **Total Discovered Destinations:** **120** (`112` internal `nukepc.in` routes + `8` external/sub-portal links).
- **Directly Navigated & Verified (`71`):** `49` HTTP 200 full pages, `2` HTTP 200 empty-body legal pages, `7` auth-protected redirects to `/sign-in`, `1` redirect to `/` (`/change-password`), `11` HTTP 404 paths, and `1` external support portal (`https://support.nukepc.in/login`).
- **Enumerated via Pagination (`41`):** Pages 2–10 of `/accessories/{slug}` (`57` total accessories; `16` PDPs individually loaded).
- **External Destinations (`8`):** Google Play, App Store, Instagram, YouTube, Google Maps, WhatsApp (`wa.me/+919025380083`), `mailto:`/`tel:`, BuildCores OpenDB attribution.

---

## 2. Global Chrome: Header, Navigation & Footer

| Element | Structure & Links | Verification Class |
| :--- | :--- | :---: |
| **Desktop Header (`>= 1100px` `2lg`)** | Sticky `72px` (`xl:1280+`) / `65px` bar. Left: `NUKEPC` logo (`/`). Center: `650×48px` glass pill nav with **7 single-level links** (`Home` `/`, `Prebuild` `/prebuild`, `Accessories` `/accessories`, `About` `/about`, `My Configurations` `/quote/my-configurations`, `Blog` `/blog`, `Gallery` `/gallery` — 0 dropdowns). Right: `#ff5123` `Login` pill (`/sign-in`) or authenticated `Account menu` avatar (`/my-profile`, `/orders`, Cart Drawer). | **A** |
| **Tablet Header (`640px–1099px`)** | Center nav pill and `Login` button hide (`hidden 2lg:flex`), mobile bottom dock hides (`sm:hidden`), leaving **only** logo + `32×32px` `Account menu` avatar (**Tablet Nav Dead Zone `DEF-01`**). | **A** |
| **Mobile Header & Dock (`< 640px`)** | Top: `65px` logo + `32×32px` `Account menu` avatar. Bottom fixed `mnav-dock`: Guest = `Pre-Builds`, `Support` (`support.nukepc.in`), central `66×66px` `+ BUILD NOW` FAB (opens 6-purpose intent modal) + right-side `48×48px` Call & WhatsApp FABs. Auth (`B` in JS): expands to `Pre-Builds`, `Support`, `+`, `My Orders`, `My Config` and hides Phone/WhatsApp stack. | **A** (Guest) / **B** (Auth dock) |
| **Minimal `/enquiry` Header** | `64px` (`1440`) / `48px` (`375`) `#111111` sticky top bar with logo only; global footer & FABs omitted. | **A** |
| **Auth Split Shell (`/sign-*`, `/forgot-*`)** | Global header, footer, dock, and WhatsApp FAB completely omitted (`0×0`); `100vh` 50/50 split layout. | **A** |
| **Global Footer (`#0b0b0b`)** | `448px` (desktop), `664px` (tablet), `1133px` (mobile). 4 zones: **Brand/Social** (Play Store, App Store, Instagram, YouTube); **Explore (6)** (`Home`, `About Us`, `Founder`, `Prebuild`, `Accessories`, `PSU Calculator`); **Help (5)** (`FAQ`, `Contact Us`, `Refund Policy`, `Privacy Policy`, `Terms of Service`); **Reach to us (`2×2`)** (`support@nukepc.in`, `enquiry@nukepc.in`, `+91 90253 80083`, Chennai Google Maps). | **A** |

---

## 3. Page-by-Page Inventory & Feature Breakdown

### 3.1 Homepage (`/`, `8,384px` height @ `1440×900`) — **10 Sections**

| Section | Vertical Pos / Bg | Documented Features & Elements | Class |
| :--- | :--- | :--- | :---: |
| **1. Hero** | `y=0`, `828px`, `#0b0b0b` | `"Power Your Journey"` `h1`, value proposition copy, `Build Now ↗` (scrolls to `#get-quote`), `Priority - Rs.299 ⚡` (time-gated `9AM–7PM IST` Zoho consulting modal), founder + rig cutout with `%` loader & sunrise glow. | **A** |
| **2. Use-Case Selector (`#get-quote`)** | `y=836`, `~700px`, `#000` | *"Explore PCs by What You Do"* — 6 skewed `.purpose-card` tabs/links (`Gaming / Streaming`, `Content Creation`, `Engineering & Software Development PCs`, `Trading & Office Productivity PCs`, `AI Workstation PCs`, `Server PCs`) routing to `/enquiry?purpose=<slug>&src=home`. | **A** |
| **3. Process Strip** | `y=1,536`, `409px`, `#000` | *"What Happens Next?"* — 5 horizontal milestones (`01 Configuration Sent` → `02 Expert Consulting` → `03 Assembly & Testing` → `04 Secure Packaging` → `05 Pan India Delivery`). | **A** |
| **4. Prebuilt Showcase** | `y=1,945`, `841px`, `#000` | 4-column carousel (`242×360px` dark cards) featuring prebuilt systems + `View More` CTA (`/prebuild`). | **A** |
| **5. 3D Experience (`>= 768px`)** | `y=2,786`, `828px`, `#0b0b0b` | *"The details you see through the glass."* — `670×714px` Three.js `r186` `<canvas>` (`nukepc-build-v2.glb`, deferred until `Power on the build`) + 5 interactive chapters (`1 CPU`, `2 RAM`, `3 Motherboard`, `4 GPU`, `5 SMPS`). Hidden `< 768px`. | **A** |
| **6. Mobile App Showcase** | `y=3,614`, `900px`, `#000` | `#get-the-app`: Google Play + App Store badges + dual phone mockup (`GSAP ScrollTrigger` + cursor parallax `>=1030px`). | **A** |
| **7. YouTube Hub** | `y=4,514`, `580px`, `#000` | `@NukePCofficial · 180K subscribers`, `Subscribe` CTA, `Videos | Shorts` tabs, 3 lazy-facade YouTube embeds. | **A** |
| **8. How It Works** | `y=5,094`, `900px`, `#faf7f5` | Light section via `curve.svg` wedge; `01. Customer Persona`–`05. Pan-India Free Delivery` interactive accordions. | **A** |
| **9. Customer Journey** | `y=5,994`, `1,087px`, `#000` | Interactive `Website | WhatsApp` toggle + 9-stage storyboard (`Start`, `Call`, `Quote`, `Confirm`, `Build`, `Pack`, `Delivery`, `Support`, `Any screen`), Play/Pause, Prev/Next, inline `wa.me` starter & simulated `nukepc.in/quote` preview. | **A** |
| **10. FAQ Preview** | `y=7,081`, `~855px`, `#faf7f5` | Expandable FAQ accordions + chamfered `.nk-cut` `View More` button (`/faq`). | **A** |

### 3.2 Catalog, Product Detail & Builder Tool Pages

| Route | Title / Scale | Sections & Documented Features | Class |
| :--- | :--- | :--- | :---: |
| **`/prebuild`** | `6` PCs (`1,991px`) | Breadcrumb, sticky `248px` sidebar (5 purpose checkboxes + budget slider `₹25k–₹10L` + `Apply budget`), `ListingSearch` (`id="listing-search"`), `Sort` (`Newest`, `Lowest price`, `Highest price`), 3-col grid (`6` PCs), inline 4-slide promo carousel. | **A** |
| **`/prebuild/[slug]`** (`6` SKUs) | `4,883px` (`blue-pill-pc-2.0`, `red-pill-pc-20`, `rtx-gaming-pc`, `daily-productivity-pc`, `red-pill-pc`, and buggy **`-`**) | Breadcrumb, 5-photo gallery + zoom lightbox (`↗`), `MRP`/`You pay`/`Save ₹...`, `Lifetime Technical Support`, purchase counter, `CustomizeToggle` (`RAM` size+sticks, `Primary Storage`, `Secondary Storage`, `Case`), `Add to Cart →` (auth-gated), `Explore Accessories`, `Tech specs` (6 warranty tiles), `About This Build` (8 rows), `Estimated Benchmarks` (Cinebench R23, Premiere Pro, Blender, Gaming FPS), 10-row FAQ, `You May Also Like` carousel, `Customer Reviews` (`No reviews yet`). *(SSR customization price delta timed out in live probe.)* | **A** / **B** |
| **`/accessories`** | `57` products (`10` pages, `1,995px`) | Breadcrumb, sidebar (4 category checkboxes: `Monitor`, `Mouse`, `Keyboard`, `Others`; budget slider erroneously capped at `₹50,000`), `ListingSearch`, `Sort`, 3-col grid (`6`/page), promo carousel, `Previous`/`Next` pagination. | **A** |
| **`/accessories/[slug]`** | `16` loaded, `41` paginated (`3,309px`) | Breadcrumb, 5-photo gallery + zoom lightbox, `Availability: In stock`, `Color` variant chips, `2×2` `Product details` (`Brand`, `Category`, `Model/SKU`, `Color`), `About This Product` (6 rows), 5-row FAQ, `@suggested` parallel slot (`You May Like To Add`), `Customer Reviews`, `Explore Prebuild PCs`, `Add to Cart →` (auth-gated). | **A** (16) / **D** (41) |
| **`/enquiry`** (`+ 7` query variants) | `3`-step (`934px`) / `2`-step (`900px`) | Minimal header, linear progressbar (`33%→67%→100%`), Step 1 `Purpose` (`6` cards), Step 2 `Budget` (`4` ranges + `CUSTOM` `₹1.5L–₹1Cr` + `₹2L/3L/5L/10L` chips), Step 3 `Timeline` (`5` options), Contact Modal (`name`, `email`, `mobile`, honeypot) → 6-digit SMS OTP modal → Confirmation / 24h dedup modal. | **A** (Steps 1–2) / **B** (Step 3–OTP) |
| **`/power-supply-calculator`** | `5,121px` | Dark console: Popular build presets (`Check power` / `Buy`), `597` CPU & `276` GPU searchable comboboxes + vendor pills + manual `1–1000W` override, collapsible Memory/Storage/Motherboard & cooling/Fans & extras/OC sections, sticky wattage/12V/EPS/UPS/TNPDCL bill panel, `#b=` `Share` URL, PDF `Download report`, `Build Now` (`/enquiry?src=psu`); Light guide + 20-GPU table + 10 FAQs + OpenDB attribution. | **A** |

### 3.3 Editorial, Legal, Auth, Protected & Support Pages

| Route Group | Routes | Documented Features & Status | Class |
| :--- | :--- | :--- | :---: |
| **Editorial & Brand** | `/about` (`4,660px`), `/founder` (`2,176px`), `/blog` (`2,271px`), `/blog/[slug]` (`4` articles, `7,392px`), `/gallery` (`22,804px`, `Gallery \| Wallpapers` + `All\|White\|black`), `/faq` (`56,063px` searchable), `/contact-us` (`1,140px` static info only, no form) | Rich brand storytelling, stacked creator testimonials (`/about`), right dot rail, sticky 10-item blog TOC (`/blog/*`), CloudFront Blob wallpaper downloader (`/gallery`), legacy white layout (`/contact-us`). | **A** |
| **Legal** | `/privacy-policy` (`3,048px`), `/refund-policy`, `/terms-of-service` | `/privacy-policy` renders full legal text. **`/refund-policy` & `/terms-of-service` return HTTP 200 with completely empty `<main>` containers (`unk_13050e...`).** | **A** (Defect) |
| **Auth Pages** | `/sign-in`, `/sign-up`, `/forgot-password-verify` (`900px` locked split) | `/sign-in`: `Sign in\|Sign up` switch, Google GSI, Email/Password Formik+Yup. `/sign-up`: 3-step `inert` flow (Email w/ Gmail 1-tap pulse → Password live rules + agreement → 6-digit Email OTP w/ 5:00 timer). `/forgot-password-verify`: Email → OTP → Reset. | **A** (`/sign-in`, `/sign-up` UI) / **B** (OTP/reset submit) |
| **Protected Routes (`7 + 1`)** | `/quote`, `/quote/my-configurations`, `/cart`, `/cart/payment`, `/my-profile`, `/orders`, `/tickets`, `/support`, `/change-password` | Middleware/client redirect to `/sign-in` (storing `localStorage.prevRoute`; `/change-password` redirects to `/`). Internal screens reconstructed from Redux/Axios chunks (`unk_7995e7...`). | **B** (JS logic) / **D** (Live DOM) |
| **Support Portal** | `https://support.nukepc.in/login` | Separate Vite + React SPA (`nginx/1.26.3`), dark/light toggle, **10-digit Phone + OTP** login only (no SSO with `nukepc.in`). | **A** (Login) / **D** (Portal) |
| **Inaccessible (`404`)** | `/checkout`, `/login`, `/account`, `/terms-and-conditions`, `/payments`, `/review`, `/user/enquiries`, `/user/accessories`, `/user/reviews`, `/private`, `/private/` | Return HTTP `404` on `nukepc.in` (most are `api.nukepc.in` REST paths or retired names; `unk_c54756...`). | **A** (404) / **C** (API paths) |
