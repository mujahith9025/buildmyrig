# 01 — Project Structure Audit

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Complete Project, Reverse Engineering & Antigravity Environment Audit (Read-Only)  
**Audit Date:** 2026-12-13  
**Workspace Root:** `d:\My Project\` (with secondary workspace `d:\Project\`)

---

## 1. Executive Summary

This document establishes the verified filesystem inventory across both primary directories of the reconstruction programme—**Build My Rig** (`d:\My Project\BuildMyRig\`) and the **NukePC Reverse Engineering Repository** (`d:\My Project\nukepc-reverse-engineering\`)—alongside sibling workspace folders and Antigravity runtime directories. All file counts, directory trees, git state, and configuration files documented below were inspected directly without modifying any application source code, database schema, dependencies, or read-only research artifacts.

---

## 2. Workspace Top-Level Layout (`d:\My Project\`)

| Directory / Path | Classification | Role in Reconstruction Programme | Status |
| :--- | :--- | :--- | :--- |
| [BuildMyRig/](file:///d:/My%20Project/BuildMyRig/) | **Target Application Repository** | Existing Next.js 16.5.0 / Supabase multi-vendor platform (Stages 1–7, Phases 0–40). Primary target to reconstruct visually and experientially. | Active Git repo (`main` @ `cc949a3`) |
| [nukepc-reverse-engineering/](file:///d:/My%20Project/nukepc-reverse-engineering/) | **Primary REA Reference Repository** | Completed 13-folder (`00_project_setup`–`12_reconstruction`) reverse engineering study of `https://nukepc.in/` (`318` files, `178,092,088` bytes). | **Strictly Read-Only** |
| `.playwright-cli/` | Local Browser Tool Cache | Playwright CLI temporary cache/traces from prior browser work. | Unrelated runtime artifact |
| `HabitFlow/`, `Safe Steps/`, `Streak & Spend/`, `WebInspect AI/` | Unrelated Sibling Projects | Separate workspace directories not part of BuildMyRig. | Out of scope |
| `d:\Project\` | Secondary Workspace Root | Older Python/AI workspace folders. | Out of scope |

---

## 3. Build My Rig Repository Structure (`d:\My Project\BuildMyRig\`)

### 3.1 Root Configuration & Tooling Files

| File | Purpose & Verified Observations |
| :--- | :--- |
| [package.json](file:///d:/My%20Project/BuildMyRig/package.json) | App package `buildmyrig@0.1.0`; defines Next.js `16.5.0`, React `19.3.1`, TypeScript `^5`, Tailwind `4.3.3`, Three.js `^0.187.0`, Supabase SSR/JS, Vitest `^5.1.2`, Playwright `^1.65.2`. |
| [AGENTS.md](file:///d:/My%20Project/BuildMyRig/AGENTS.md) | Notes Next.js `16.5.0` breaking-change awareness and directs agents to inspect `node_modules/next/dist/docs/`. |
| [next.config.ts](file:///d:/My%20Project/BuildMyRig/next.config.ts) | `poweredByHeader: false`; image formats `avif`/`webp` for `*.supabase.co`; Turbopack CSS loader `@tailwindcss/turbopack`; strict CSP (`script-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob: https://*.supabase.co`), HSTS, `X-Frame-Options: DENY`, `X-Robots-Tag: noindex` on `/admin`, `/shop`, `/my-builds`, `/my-enquiries`, `/account`, `/notifications`. |
| [tsconfig.json](file:///d:/My%20Project/BuildMyRig/tsconfig.json) | TypeScript strict compilation config (`@/*` path alias to `./src/*`). |
| [eslint.config.mjs](file:///d:/My%20Project/BuildMyRig/eslint.config.mjs) | ESLint flat configuration extending `eslint-config-next` (`16.5.0`). |
| [.prettierrc](file:///d:/My%20Project/BuildMyRig/.prettierrc) | Prettier code formatting rules checked by `npm run format:check`. |
| [vitest.config.mts](file:///d:/My%20Project/BuildMyRig/vitest.config.mts) | Vitest `^5.1.2` + `jsdom` unit & integration test configuration (`server-only` mocked in `tests/mocks/server-only.ts`). |
| [playwright.config.ts](file:///d:/My%20Project/BuildMyRig/playwright.config.ts) | Chromium Playwright E2E runner targeting `http://127.0.0.1:3200` (`npm run start -- --port 3200`), `workers: 2` locally. |
| [.env.example](file:///d:/My%20Project/BuildMyRig/.env.example) | Environment variable template. **Note:** `.env.local` is absent in this local workspace. |
| `structure.txt` | Baseline directory dump generated prior to reconstruction planning. |
| `README.md` | **Not present** in repository root. |

### 3.2 Directory Tree Summary

```text
d:\My Project\BuildMyRig\
├── .github/workflows/        # ci-cd.yml & GitHub Actions pipelines (verified run #49070967698)
├── docs/
│   ├── phase-00/ .. phase-34/# 35 per-phase architectural & completion reports
│   ├── stage-7/              # phase-35..phase-40 + BUILDMYRIG_STAGE_7_FINAL_REPORT.md
│   └── nuke-pc-reconstruction/
│       └── phase-01-audit/   # Current Phase 1 read-only audit deliverables (01..10)
├── public/                   # 4 assets: favicon.svg, icon-192.svg, icon-512.svg, sw.js
├── src/
│   ├── app/                  # 56 page.tsx routes & 101 route.ts API handlers across (customer), (shop), (admin), auth
│   ├── components/
│   │   ├── customer/         # 28 customer UI modules (header, mobile dock, builder, catalogue, enquiries, reviews)
│   │   ├── shop/             # Shop-owner portal dashboard, inventory, enquiries, follow-ups, reports
│   │   ├── admin/            # Super Admin dashboard, shop governance, catalogue, analytics, audit
│   │   ├── shared/           # 11 shared primitives (brand-mark, global-search-bar, theme-provider, error boundaries)
│   │   ├── three/            # 3 React Three.js visualizer components (pc-3d-visualizer, pc-3d-canvas, pc-2d-fallback)
│   │   └── ui/               # 10 shadcn-style Radix primitives (alert, badge, button, card, dialog, input, select, sheet, skeleton, switch)
│   ├── hooks/                # 2 hooks: use-live-notifications.ts, use-media-query.ts
│   ├── lib/                  # 17 modular domain folders + env.ts, logger.ts, shop-selection.ts, utils.ts
│   ├── services/             # 26 domain service modules with server-only enforcement
│   ├── styles/               # tokens.css (light & dark CSS variables, elevation, focus tokens)
│   ├── types/                # database.types.ts & domain TypeScript contracts
│   └── proxy.ts              # Next.js 16 session refresh & role portal route proxy
├── supabase/
│   └── migrations/           # 21 sequential PostgreSQL migrations (0001..0021) + 28 RLS-enabled tables
└── tests/
    ├── e2e/                  # 28 root specs + 3 specs under phase36/ = 31 Playwright spec files
    ├── mocks/                # server-only.ts mock
    └── unit/                 # 29 Vitest unit/security/concurrency test suites
```

---

## 4. NukePC REA Repository Structure (`d:\My Project\nukepc-reverse-engineering\`)

Total observed footprint: **318 files** totaling **178,092,088 bytes (~169.84 MiB)** across **13 numbered folders** (`00_project_setup`–`12_reconstruction`) plus root [structure.txt](file:///d:/My%20Project/nukepc-reverse-engineering/structure.txt).

| Folder | Role | Observed Artifacts & File Types |
| :--- | :--- | :--- |
| `00_project_setup/` | Tooling & Methodology | [PROJECT_EXECUTION_PLAN.md](file:///d:/My%20Project/nukepc-reverse-engineering/00_project_setup/PROJECT_EXECUTION_PLAN.md), [REA_CAPABILITY_REPORT.md](file:///d:/My%20Project/nukepc-reverse-engineering/00_project_setup/REA_CAPABILITY_REPORT.md), tool inventory. |
| `01_website_discovery/` | Footprint & Sitemap | [COMPLETE_SITEMAP.md](file:///d:/My%20Project/nukepc-reverse-engineering/01_website_discovery/COMPLETE_SITEMAP.md), [ROUTE_INVENTORY.md](file:///d:/My%20Project/nukepc-reverse-engineering/01_website_discovery/ROUTE_INVENTORY.md), [NAVIGATION_STRUCTURE.md](file:///d:/My%20Project/nukepc-reverse-engineering/01_website_discovery/NAVIGATION_STRUCTURE.md), tech stack & bundle manifest. |
| `02_visual_analysis/` | Design Tokens & Visuals | [BRAND_IDENTITY.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/BRAND_IDENTITY.md), [COLOUR_SYSTEM.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/COLOUR_SYSTEM.md), [TYPOGRAPHY.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/TYPOGRAPHY.md), [LAYOUT_SYSTEM.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/LAYOUT_SYSTEM.md), [COMPONENT_INVENTORY.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/COMPONENT_INVENTORY.md), [VISUAL_ASSET_REFERENCE.md](file:///d:/My%20Project/nukepc-reverse-engineering/02_visual_analysis/VISUAL_ASSET_REFERENCE.md), screenshots. |
| `03_ux_analysis/` | Customer Flows & Friction | [CUSTOM_PC_CUSTOMER_JOURNEY.md](file:///d:/My%20Project/nukepc-reverse-engineering/03_ux_analysis/CUSTOM_PC_CUSTOMER_JOURNEY.md), [CONVERSION_ANALYSIS.md](file:///d:/My%20Project/nukepc-reverse-engineering/03_ux_analysis/CONVERSION_ANALYSIS.md), [UX_FRICTION_AND_USABILITY.md](file:///d:/My%20Project/nukepc-reverse-engineering/03_ux_analysis/UX_FRICTION_AND_USABILITY.md), accessibility tree & screenshots. |
| `04_functionality/` | Configurator, PSU, Quote | Prebuild customization rules, accessories catalog/filter logic, PSU OpenDB estimator, enquiry wizard & cart drawer docs. |
| `05_interactions/` | Motion, GSAP & Listeners | Event listener map, `71` CSS `@keyframes`, WAAPI & GSAP `3.12.5` timeline notes, micro-interactions, scroll choreography. |
| `06_technical_analysis/` | Next.js Chunks & Architecture | Chunk module graph (`84` JS files exported in `11_assets/`), state/routing internals. |
| `07_backend_analysis/` | API, OpenReplay, Analytics | Observed endpoints, Auth/OTP contracts, CloudFront/S3/GTM/Meta Pixel telemetry. |
| `08_3d_analysis/` | Three.js `r186` & GLB | `nukepc-build-v2.glb` hotspot geometry, camera/lighting & interactive toggle evidence (`evidence_3d_powered_on.png`). |
| `09_responsive_analysis/` | Multi-Viewport QA | [BREAKPOINT_ANALYSIS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/BREAKPOINT_ANALYSIS.md), [MOBILE_RESPONSIVENESS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/MOBILE_RESPONSIVENESS.md), [TABLET_RESPONSIVENESS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/TABLET_RESPONSIVENESS.md), [DESKTOP_RESPONSIVENESS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/DESKTOP_RESPONSIVENESS.md), [RESPONSIVE_DEFECTS.md](file:///d:/My%20Project/nukepc-reverse-engineering/09_responsive_analysis/RESPONSIVE_DEFECTS.md) + viewport screenshots. |
| `10_performance_seo/` | CWV, Coverage, SEO | CLS/LCP findings (including CLS `0.369` & image MIME observation), V8 coverage, sitemap/meta/structured data audit. |
| `11_assets/` | Captured Scripts & Media | `97` files: `84` exported `.js` scripts, manifests, images, fonts (`Fractul-*.woff2`), WebGL/asset inventories. |
| `12_reconstruction/` | Clean-Room Blueprints | `13` files: reconstruction specifications, design token drafts, architecture blueprint, REA obligation ledger & coverage JSONs. |

---

## 5. Git & Environment Sync Verification

- **Git Remote & History (`BuildMyRig`):** Connected to `https://github.com/mujahith9025/buildmyrig` (`main`), latest commit `cc949a3`. Working tree was clean prior to creating Phase 1 audit reports.
- **Deployed Infrastructure Baseline:**
  - **Vercel:** `buildmyrig` (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`), live at `https://buildmyrig-six.vercel.app` (`/api/v1/health` verified HTTP 200).
  - **Supabase:** `buildmyrig` (`lcaavwhxeggboivzkhni`, `ap-south-1`), 21 migrations (`0001`–`0021`), 28 RLS-enabled tables, 19 master component categories, 3 storage buckets (`component-images`, `shop-assets`, `shop-verification-docs`).
- **Missing Local Configuration:** `.env.local` is not present locally; Playwright backend-live tests skip cleanly without live Supabase env credentials (`role-workflows-backend.spec.ts`), whereas all local unit/build/UI/security E2E checks run deterministically.
