# Phase 01 – Complete NukePC Reverse Engineering Research Summary

**Audit Date:** 2026-12-11  
**Project:** BuildMyRig — Mobile-First Multi-Vendor Custom PC Builder Platform  
**Reference Target:** `https://nukepc.in/` + `https://support.nukepc.in/`  
**Source Corpus:** `d:\My Project\nukepc-reverse-engineering\` *(preserved strictly read-only)*

---

## 1. Complete Recursive Inspection Ledger (`nukepc-reverse-engineering/`)

A recursive inventory of `d:\My Project\nukepc-reverse-engineering\` found **317 total files** across 13 phase directories (`00_project_setup/` through `12_reconstruction/`). Zero `.html`, `.css`, `.txt`, or `.pdf` files exist inside the directory; all HTML/DOM/CSS findings are stored inside Markdown reports and JSON evidence bundles.

| File Type | Count | Total Size | Inspection Scope & Method (Honesty Ledger) |
| :--- | :---: | :---: | :--- |
| **Markdown (`.md`)** | **98** | `0.68 MB` | **100% read in full** (`3` files in `00_project_setup/` + `95` files across `01_website_discovery/`–`12_reconstruction/`). |
| **JSON (`.json`)** | **15** | `91.94 MB` | **All 15 inspected structurally** (top-level keys, `records`/`evidence`/`unknowns` counts, sizes) via Python; `manifest.webmanifest` (`891 B`) and `11_assets/exported_scripts/homepage/manifest.json` (`78,271 B`) inspected directly. Large `rea_phase1..9_bundle.json` (`5.35–9.38 MB` each) contain raw base64 DOM/screenshot payloads and were **not** read line-by-line; their findings are fully synthesized in the Phase 01–12 `.md` corpus. |
| **JavaScript (`.js`)** | **84** | `1.07 MB` | `56` isolated + `28` origin-mapped Next.js chunks under `11_assets/exported_scripts/homepage/files/`. Inventoried via `manifest.json` (`84` scripts); specific bundle behavior is documented in `06_technical_analysis/`, `07_backend_analysis/`, and `08_3d_analysis/` rather than reading all minified chunks manually. |
| **Screenshots (`.png`)** | **117** | `76.11 MB` | **13 key screenshots inspected visually** (`home_390x844`, `build_modal_390x844`, `drawer_390x844`, `prebuild_390x844`, `prebuild_detail_390x844`, `accessories_390x844`, `psu_calc_375x812`, `enquiry_375x812`, `home_768x1024`, `p5_mobile_filter_sheet`, `p5_whatsapp_dialog`, `home_3d_active_1440x900`, `evidence_3d_chapter_gpu`, `ux_psu_calculator_active`, `p4_psu_high_end`, `prebuild_detail_full_1440` — 16 images opened); remaining `.png` files were verified via `SCREENSHOT_INDEX.md` and `RESPONSIVE_SCREENSHOT_INDEX.md`. |
| **Web Fonts (`.woff2`)** | **2** | `0.03 MB` | `BebasNeue-400-subset.woff2` (`8,596 B`) and `DawningOfANewDay-400-subset.woff2` (`17,820 B`) in `11_assets/permitted_open_assets/fonts_ofl/` — binary font files not parsed; license verified as SIL OFL 1.1 in `FONTS_AND_TYPOGRAPHY_ASSETS.md`. |
| **Web Manifest (`.webmanifest`)** | **1** | `891 B` | `11_assets/permitted_open_assets/manifests/manifest.webmanifest` — **read in full**. |

---

## 2. Executive Synthesis of NukePC Architecture & Product Model

1. **Product Positioning & Storefront Stack:**
   - NukePC (`https://nukepc.in/`) is a **single-vendor, price-transparent custom & prebuilt PC e-commerce platform** built on **Next.js `14.1.3` App Router** (`React 18.3 canary`), **Redux Toolkit** (`5` slices: `auth`, `cart`, `orders`, `quote`, `user`), **Axios `1.6.8`**, **Formik + Yup**, **Tailwind CSS `v3.4.3`** + `.nk-brand` custom CSS tokens + CSS Modules + `styled-jsx` + `goober`, **GSAP + ScrollTrigger `3.12.5`**, and **imperative Three.js `r186`** (`nukepc-build-v2.glb`, `1.53 MB` compressed).
   - Backend API (`https://api.nukepc.in`) is an **Express.js** service with `withCredentials: true` CORS, JWT `id_token` + refresh cookie auth, SSE (`/sse/stream`), **AWS CloudFront + S3** media/presigned uploads, **Zoho Payments** (`zpayments.js`) + manual UTR transfer, **Meta Pixel + CAPI**, **GA4**, **self-hosted OpenReplay**, and **Cloudflare** edge proxy.
   - Support lives on a separate Vite + React SPA (`https://support.nukepc.in`) authenticated solely via 10-digit Phone + OTP (no SSO with `nukepc.in`).
2. **Fragmented PC-Building Experience:**
   - Rather than a single part-by-part custom configurator, NukePC splits PC building into **4 disconnected surfaces**:
     1. `/enquiry` — a 3-step consultative lead wizard (Purpose → Budget → Timeline → SMS OTP) with **no component picker**.
     2. `/prebuild/[slug]` — a semi-custom prebuilt configurator (6 fixed SKUs; customizable only on RAM, Primary/Secondary Storage, and Cabinet via URL query params; CPU & GPU locked).
     3. `/power-supply-calculator` — a client-side `597` CPU / `276` GPU PSU & compatibility tool (socket + DDR generation + iGPU check) whose `Build Now` CTA drops selected parts when linking to `/enquiry?src=psu`.
     4. `/quote` & `/quote/my-configurations` — auth-gated quotation review & ordering (UI visually unverified due to auth wall `unk_7995e7...`).
3. **Key Strengths Worth Adapting for BuildMyRig:**
   - High-converting guided onboarding (`Build Now` → use-case selection → budget/timeline).
   - Deterministic `Kf()` PSU wattage & UPS VA calculation engine (`597` CPUs, `276` GPUs, DDR auto-migration, `#b=` URL sharing, PDF report).
   - Prebuilt customization toggle (`CustomizeToggle` + URL-synced option state) and clear 6-card hardware warranty/benchmark presentation.
   - 11-stage transparent build & testing tracker (`Order placed` → `Under assembly` → `Under testing` → `Checklist` → `Delivered`).
   - Mobile bottom floating dock (`mnav-dock`) with central `+ BUILD NOW` action and WhatsApp pre-filled starter (`wa.me`).
4. **Critical NukePC Defects & Commercial Mismatches BuildMyRig Must Solve:**
   - **Single-Vendor & Public Pricing vs. BuildMyRig:** NukePC exposes component prices, `MRP`, `Save ₹...`, `₹9,990` booking totals, and price sliders everywhere. **BuildMyRig is a multi-vendor marketplace where customers must NEVER see component prices, vendor purchase prices, profit margins, quotations, or PC configuration totals.**
   - **Tablet Nav Dead Zone (`640px–1099px`):** Zero navigation links between `640px` and `1099px` (`DEF-01`).
   - **Mobile Overlaps & Sub-44px Controls:** Bottom-right Phone/WhatsApp FABs overlap product card actions on `/prebuild` & `/accessories` (`DEF-03`); `Account menu` (`32×32`), chips (`30–32px`), and carousel arrows (`28×28`) fail 44px touch targets (`DEF-02`, `DEF-05`).
   - **Accessibility & Performance Bugs:** White text on `#ff5123` fails WCAG AA (`3.25:1`); `/prebuild/blue-pill-pc-2.0` suffers `CLS: 0.369` from unresized `3154×3153` CloudFront WebPs; `18` `.ttf` font preloads (`~674 KB`) stall FCP/LCP; `/gallery` mounts `9,765` DOM nodes; `GTAOPass` emits `1,000+` WebGL2 D3D11 warnings; `/refund-policy` & `/terms-of-service` render empty `<main>`; `/prebuild/-` has a broken slug; `id_token` in `localStorage` exposes JWTs to XSS.
   - **Proprietary Asset Boundary:** NukePC logos, founder/celebrity photos, `Fractul`/`Neue Haas` commercial fonts, `42+` trademarked badges, and `nukepc-build-v2.glb` cannot be reused—BuildMyRig must use original branding, SIL OFL fonts (`Inter`/`Plus Jakarta Sans`/`Space Grotesk`), and original product/3D assets.

---

## 3. Evidence Classification Framework (Applied Across All Phase 01 Docs)

Every claim in Phase 01 is tagged using the four-tier classification required by Task 6:

| Class | Meaning | Evidence Standard |
| :---: | :--- | :--- |
| **A** | **Directly Observed & Verified** | Directly observed in live browser DOM, computed CSS, network payloads, `manifest.json`, exported JS chunks, or inspected screenshots. |
| **B** | **Supported by Research Evidence (Partially Verified)** | Observed in extracted production JS chunks (`5610-*`, `1866-*`, `page-*.js`) or partial live probes, but end-to-end submission/SSR state was intentionally skipped (e.g., live OTP/payment) or timed out. |
| **C** | **Inferred from Available Evidence** | Reasoned from API contracts, MongoDB `_id`/`__v` payload patterns, enum strings, or UX taxonomies without direct backend code access. |
| **D** | **Unknown / Requires Investigation** | Behind authentication gates (`unk_7995e7...`), missing content (`/refund-policy`), server-private code, or uninspected paginated routes (`unk_d075c7...`). |
