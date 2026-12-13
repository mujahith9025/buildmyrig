# Phase 01 – NukePC Functional Feature Inventory & Classification

**Audit Date:** 2026-12-11  
**Classification Legend:**  
- **A:** Directly observed & verified in live browser/DOM/network/screenshots.  
- **B:** Supported by extracted JS/API code or partial probe (not executed end-to-end).  
- **C:** Inferred from payload shapes, enums, or architecture.  
- **D:** Unknown / auth-locked / requires further investigation.

---

## 1. Custom PC Builder, Configurator & Quotation Features

| Feature | Observed Mechanism & Evidence | Class |
| :--- | :--- | :---: |
| **Use-Case Guided Lead Funnel (`/enquiry`)** | 3-step `inert`-locked wizard (`Purpose` 6 workloads → `Budget` 4 presets + `CUSTOM` `₹1.5L–₹1Cr` w/ lakh chips → `Timeline` 5 options) + `?purpose=&src=` skip-step routing. | **A** |
| **Lead Contact, Honeypot, SMS OTP & 24h Dedupe** | Modal (`enquiry-name/email/mobile`, hidden `website` honeypot) → `POST /ad-leads/otp/send` → 6-digit OTP (`60s` cooldown) → `POST /ad-leads/submit` returning `NUKE-ENQ-...` + 24-hour mobile cooldown (`Welcome back, <Name>`). | **B** *(UI/JS verified; live OTP skipped)* |
| **Prebuilt Live Configurator (`CustomizeToggle`)** | `/prebuild/[slug]` toggles `Customize this build` (`localStorage["nukepc.prebuild.customize"]`), exposes RAM (size + `1x`/`2x` sticks), Primary SSD, Secondary HDD, and Case radios; updates URL params via `<ConfigLink>` for RSC price recalculation (`"Updating price…"`). | **A** (Toggle/URL) / **B** (SSR price delta timed out) |
| **PSU Wattage & Compatibility Calculator** | `597` CPUs, `276` GPUs (`All/AMD/Intel/NVIDIA` + searchable combobox + `1–1000W` manual override), Memory (`15`), Storage (`39`), Mobo/Cooler (`5×7`), Fans/Extras (`15W` USB/RGB), OC (`+20%` CPU / `+10%` GPU), `+25%`/`+40%` headroom, `450–2000W` SMPS tiers, `12V` Amps, EPS/ATX 3.x pins, UPS VA (`0.6` PF), TNPDCL electricity bill, `#b=` Base64URL share, PDF export. | **A** |
| **PSU Compatibility Alerts & DDR Auto-Migration** | Socket-to-DDR matrix (`AM5`/`LGA1851`/`sTR5` → DDR5, `LGA1700` → DDR4/5, `AM4`/`LGA1200` → DDR4, etc.) auto-remaps RAM on CPU change; flags `board.socket !== cpu.socket` and missing iGPU when `gpuWatts === 0`. | **A** |
| **PSU-to-Enquiry Handoff** | PSU `Build Now` navigates to `/enquiry?src=psu`, **without** carrying over chosen CPU/GPU/RAM/PSU parts. | **A** (Limitation) |
| **Authenticated Builder & Saved Quotes (`/quote`, `/quote/my-configurations`)** | Redux `quote` slice (`purpose`, `category`, `budget`, `primaryStorage`, `secondaryStorage`, `components`, `graphicsMemory` AI Workstation VRAM rule); Profile Contact Gate (`69563`); 3-tier quotes (`core`/`balanced`/`pro`), `24–48hr` validity, `₹9,990` partial booking advance, bulk delete (`/user/enquiries/bulk-delete`). | **B** (JS/API) / **D** (Live DOM) |
| **Interactive 3D PC Showcase (`/` Sec 5)** | Lazy-loaded (`>= 768px`) Three.js `r186` viewer for `nukepc-build-v2.glb` (`1.53 MB` compressed), 5 camera chapter hotspots (`CPU`, `RAM`, `Mobo`, `GPU`, `SMPS`), procedural decals/EZ Debug LEDs, `Orbit`/pan/wheel-zoom controls. | **A** |

---

## 2. Catalog, Search, Filters, Sorting & Comparison

| Feature | Observed Mechanism & Evidence | Class |
| :--- | :--- | :---: |
| **Tokenized Search (`ListingSearch`)** | Client-side space-split matching over preloaded `suggestions[]`, displaying up to 8 `<mark>`-highlighted dropdown items (`ArrowUp/Down/Enter`, `aria-activedescendant`) + `?searchTerm=` SSR submit. | **A** |
| **Category & Purpose Filtering** | URL-synced checkboxes: `/prebuild` (`5` purposes, tested `6→3` PCs); `/accessories` (`Monitor`, `Mouse`, `Keyboard`, `Others`, tested `57→5`); `/blog` (`6` pills); `/gallery` (`Gallery\|Wallpapers` + `All\|White\|black`). | **A** |
| **Dual-Thumb Budget Range Slider** | Cross-clamped `<input type="range">` (`Apply budget` / `Clear all`); `/prebuild` `₹25k–₹10L`, **`/accessories` caps visually at `₹50,000` despite `₹66,999–₹99,120` monitors**. | **A** (Cap Bug) |
| **Sorting & Pagination** | Native `<select>` (`Newest`, `Lowest price`, `Highest price` → `?sort=`); `/accessories` `Previous`/`Next` (`?pageNumber=1..10`, `6`/page, `useTransition` dimming). | **A** |
| **Side-by-Side Product Comparison** | **Not present.** No multi-SKU comparison table exists; users scan grid cards or Section 2 workload tabs. | **A** (Absent) |
| **Prebuilt & Accessory Detail Views** | 5-image gallery + zoom lightbox (`↗`), warranty tiles, `About This Build/Product` tables, `Estimated Benchmarks`, FAQs, `@suggested` / `You May Like` carousels, `Customer Reviews` (`No reviews yet`). **Bug:** High Fps Gaming links to `/prebuild/-`. | **A** |

---

## 3. E-Commerce, Checkout, Auth, Support & Integrations

| Feature | Observed Mechanism & Evidence | Class |
| :--- | :--- | :---: |
| **Email/Password + Google OAuth (`/sign-in`, `/sign-up`, `/forgot-password-verify`)** | Formik+Yup auth (`POST /api/auth/signin`), Google GSI (`POST /api/auth/google`), 3-step `/sign-up` w/ Gmail 1-tap prompt & 5-min Email OTP timer, `POST /api/auth/refresh` queue in Axios (`401`), `localStorage.id_token`. | **A** (UI) / **B** (Submit/Refresh) |
| **Auth Gate & `prevRoute` Redirect** | Protected routes & guest `Add to Cart →` save `localStorage.prevRoute` and redirect to `/sign-in`. | **A** |
| **Post-Login Profile Contact Gate (`69563`)** | Blocks enquiries/quotes until `firstName`, `lastName`, `location`, and `mobileVerifiedAt` (`/users/me/mobile/otp` + `verify` + `/keep` conflict resolution) are complete. | **B** |
| **Floating Cart Dock & Slide-Out Drawer** | Pointer-captured draggable dock (`cart:dock-y/left`), WAAPI fly-to-cart Bezier animation, swipe-to-dismiss drawer, `PUT /cart/:itemId/updateQuantity`, `PUT /cart/partialPaymentAmount` (`₹9,990` quote deposit). | **B** (JS) / **D** (Auth DOM) |
| **Coupons, Payment Gateways & Orders** | `GET /coupons/valid/:code`, `POST /orders`, **Zoho Payments** (`zpayments.js`) + **Manual Transfer** (presigned S3 UTR receipt upload); `15102` enum also lists `RAZORPAY`, `CASHFREE`, `ICICI` (active status unverified); `11`-stage build tracker + QC `/checklist` + `/os-detail` + `/emandate` + verified `review`. | **B** (Zoho/Manual) / **C** (Other enums, MongoDB backend) / **D** (Auth checkout) |
| **Priority Consulting (`₹299`)** | Ist-time-gated (`9:00 AM–7:00 PM IST`) modal launching Zoho checkout (`/zoho-payment/priority-consulting` or `/guest`), or off-hours countdown modal. | **A** (Gate/Modal) / **B** (Zoho Pay) |
| **WhatsApp Starter & Contact Triggers** | `#25D366` FAB + Section 9 `02 WhatsApp` widget building pre-filled `https://wa.me/+919025380083?text=...` URLs; Mobile Phone FAB (`tel:`). `/contact-us` has **no web form** (static cards only). | **A** |
| **Dedicated Support Portal (`support.nukepc.in`)** | Separate Vite SPA with dark/light toggle and isolated Phone + OTP login; ticket endpoints (`/tickets`, `/agent/tickets`, `/admin/tickets`). | **A** (Login) / **B** (Endpoints) / **D** (Portal UI) |
| **Analytics, Telemetry, SSE & PWA** | GA4 (`G-4NPFCN2LT9`), Meta Pixel (`971331658999019`) + first-party CAPI (`POST /meta-events`), OpenReplay (`openreplay.nukepc.in`, emails masked), `POST /client-errors`, `GET /sse/stream` (`maintenance.updated` → `router.refresh()`), Serwist `/sw.js` + PushManager VAPID. | **A** (Tags/SSE) / **B** (Authed CAPI/Push) |
| **Legal Pages (`/refund-policy`, `/terms-of-service`)** | Listed in Footer & `sitemap.xml`, return HTTP 200 with empty `<main>`. | **A** (Broken/Empty) |
