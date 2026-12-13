# Phase 01 – Research Gaps, Unknowns & Implementation Priorities

**Audit Date:** 2026-12-11  
**Sources:** `12_reconstruction/KNOWN_LIMITATIONS_AND_UNKNOWNS.md`, `01_website_discovery/PAGE_DISCOVERY_EVIDENCE.md`, `04_functionality/FEATURE_VERIFICATION_MATRIX.md`, `09_responsive_analysis/RESPONSIVE_DEFECTS.md`, `10_performance_seo/*`

---

## 1. Tracked NukePC Research Unknowns & Limitations

### A. REA Tracked Unknowns (`Phases 1–12`)

| Unknown ID | Severity | Domain | Exact Unresolved Question | Impact on BuildMyRig |
| :--- | :---: | :--- | :--- | :--- |
| **`unk_7995e718aa15...`** | **High** | `auth-protected-routes` | Exact live DOM layouts & sub-flows inside `/quote`, `/quote/my-configurations`, `/cart`, `/cart/payment`, `/orders`, `/my-profile`, `/tickets`, floating Cart Drawer drag/fly-to-cart, and `support.nukepc.in` agent/admin screens. | **Low blocker, High design ownership:** BuildMyRig must design original mobile-first UX for saved builds, customer enquiry tracking, Shop Owner dashboard, and Super Admin console rather than copying hidden NukePC internal screens. |
| **`unk_13050e692a96...`** | **Medium** | `legal-routes` | Why `/refund-policy` and `/terms-of-service` return HTTP 200 with empty `<main>` anonymously. | **Fix upfront:** Write complete, valid Terms of Service, Privacy Policy, and Marketplace Enquiry Disclaimer pages inside `<main>`. |
| **`unk_c5475689278e...`** | **Low** | `api-vs-app-paths` | Bundle literals returning 404 on `nukepc.in` (`/checkout`, `/payments`, `/review`, `/user/enquiries`, `/user/accessories`). | Partially resolved as `api.nukepc.in` endpoints; BuildMyRig defines its own clean `/api/*` contract. |
| **`unk_d075c72bbee1...`** | **Low** | `catalog-pagination` | Individual inspection of the `41` remaining paginated `/accessories/{slug}` pages (`pages 2–10`). | Shared template confirmed via `accessories/[slug]`; BuildMyRig uses a single dynamic component route. |
| **`unk_535178e28f33...`** | **Low** | `responsive-ui` | Live rendered touch spacing of authenticated `5`-slot `mnav-dock` and open `Account menu` drawer across `375×812` & `768×1024`. | BuildMyRig will test both guest & authenticated mobile/tablet nav states with Playwright across all viewports. |
| **`unk_4ebe8da6c009...`** | **Low** | `performance-field-telemetry` | Production CrUX 28-day p75 CWV over HTTP/2 & HTTP/3 (lab probes used `--disable-http2` due to Cloudflare stalls). | BuildMyRig will verify real CWV budgets (`LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`) on staging. |

### B. Structural & Verification Boundaries in Source Corpus

1. **No Backend Source Code or `.js.map` Files:** Express (`api.nukepc.in`) internal middlewares, MongoDB schemas, server-only Next.js RSC endpoints, and internal quote-generation CRM logic remain unverified directly (`C` / `D`).
2. **Prebuilt Customization SSR Timeout (`B`):** Secondary SSR fetch on `/prebuild/[slug]?ramStorageOption=...` timed out at 20s during Phase 4, leaving exact `variantPriceOverrides` server delta behavior partially verified (irrelevant to BuildMyRig customers since pricing is hidden).
3. **Payment & OTP Live Flows Skipped (`B`):** Live SMS OTP submission (`/enquiry`, `/sign-up`), password reset completion, and Zoho `₹299` checkout were withheld per anti-spam/safety rules.
4. **Windows App Control Blocked `rea-windows-x64.node`:** Static JS AST tools were bypassed via `export_web_scripts` + local Node/Python parsers during NukePC research; all `98` `.md` files and `15` `.json` bundle structures were checked in Phase 01, while `101` of `117` `.png` files and `84` raw minified `.js` chunks were not individually opened beyond their synthesized Phase 01–12 reports.
5. **Internal Doc Minor Discrepancies Observed:**
   - Prebuild #1 slug is spelled `/prebuild/blue-pill-pc-2.0` in `COMPLETE_SITEMAP.md`/`ROUTE_INVENTORY.md` vs `/prebuild/blue-pill-pc-20` in `PAGE_VISUAL_BREAKDOWN.md`/`SCREENSHOT_INDEX.md`.
   - `/privacy-policy` is cited as `6` sections in `COMPLETE_SITEMAP.md` vs `1–10` sections in `LAYOUT_SYSTEM.md`/`PAGE_VISUAL_BREAKDOWN.md`.

---

## 2. BuildMyRig Capabilities Absent from NukePC (Net-New Architecture Needed)

NukePC provides **zero** reference implementation for the core multi-vendor & hidden-pricing differentiators of BuildMyRig:
1. **Multi-Vendor Tenant Model & Admin Approval Lifecycle:** Shop Owner onboarding, document/business verification, `PENDING → APPROVED → SUSPENDED` state machine, and per-shop isolation.
2. **Shop-Specific Component Inventory & Hidden Private Margin Tracking:** Decoupling public technical specs from vendor stock flags and vendor-private purchase/selling/margin numbers.
3. **Zero-Price Customer Serialization Layer:** Ensuring customer views, APIs, share links, and WhatsApp summaries never leak SKU prices, totals, or quotes.
4. **Unified Slot-Based Mobile-First Builder + Physical Clearance Engine:** Combining component picking, physical clearances (GPU length, cooler height, chassis form factor, RAM slots, storage bays), and live PSU wattage in one mobile-first screen.
5. **Customer Profile Autofill & Shop-Targeted WhatsApp Enquiry Routing:** Routing enquiries to the chosen shop's WhatsApp + Shop Owner Dashboard with customer profile autofill.
6. **Multi-Role Analytics & Reporting:** Platform KPIs for Super Admin + private conversion/stock/margin analytics for approved Shop Owners.

---

## 3. Recommended Implementation Priorities (Phase 02 Onward)

| Priority | Phase / Workstream | Rationale |
| :---: | :--- | :--- |
| **P0 (Critical)** | **Phase 02: System Architecture, DB Schema & Commercial Price-Hiding Spec** | Lock normalized PostgreSQL + Prisma multi-vendor schema, 3-role RBAC/RLS boundaries, zero-price Customer DTO contract, and deterministic compatibility + PSU rules before writing app code. |
| **P0 (Critical)** | **Mobile-First Design System (`DESIGN.md`) & Shell Prototype** | Establish WCAG AA accessible color tokens, `<= 3` WOFF2 fonts, fixed `640–1099px` tablet nav + `< 640px` bottom dock (`>= 44px` tap targets, zero FAB overlap). |
| **P0 (Critical)** | **Auth, Shop Registration/Approval & Customer Profile Autofill** | Foundation for all 3 roles (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`) using `HttpOnly` cookie sessions. |
| **P0 (Critical)** | **Canonical Component Catalogue + Shop Inventory + Builder + Compatibility/PSU Engine** | Core product value: shop selection → slot-based mobile builder → deterministic compatibility & PSU check → save/edit build. |
| **P0 (Critical)** | **Customer Enquiry + WhatsApp Integration + Shop Owner Enquiry Console** | Completes primary user journey (autofilled enquiry → DB record + `wa.me` shop message → Shop Owner status/notes management). |
| **P1 (High)** | **Super Admin Moderation, Legal Pages & Role-Scoped Analytics/Reports** | Completes governance, compliance, and business reporting for Shop Owners and Super Admin. |
| **P1 (High)** | **Mobile E2E, Security, Price-Leakage & CWV Verification Suite** | Automated Vitest + Playwright (`375×812`, `390×844`, `768×1024`, `1440×900`) + `@axe-core/playwright` + DTO price-leak assertions. |
| **P2 (Enhancement)** | **Optional Mobile-Safe 3D Rig Preview & Advanced Workload Presets** | Original Meshopt `.glb` R3F viewer (desktop + opt-in mobile) with baked AO and zero `GTAOPass` WebGL2 errors. |
