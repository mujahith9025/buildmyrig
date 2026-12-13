# BuildMyRig – Phase 36 End-to-End Test Strategy

## Objective & Scope

Validate BuildMyRig across all three existing roles (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`), public discovery workflows, Stage 6 advanced modules (PC Builder, 3D Visualizer, Global Search, Stock Inventory, Reviews), and negative/security error paths without weakening authorization or falsifying live-backend passes.

## Three-Role Identity Model Verified in Codebase

1. `CUSTOMER` (`src/lib/auth/roles.ts`) — owns personal profile, saved PC builds, enquiries, notifications, and completed-enquiry reviews.
2. `SHOP_OWNER` (`OWNER`, `MANAGER`, `STAFF` via `shop_members` + `src/lib/auth/permissions.ts`) — scoped strictly to their approved `shopId`.
3. `SUPER_ADMIN` — governs platform shop approvals, master catalogue, users, review moderation, analytics, and settings.

## Two-Tier Verification Execution Model

- **Tier 1 — Live Next.js Production Server via Playwright (`npm run test:e2e` + `--trace=on`):**
  - Verifies unauthenticated public journeys, Search/Builder/3D/Compare UI workflows, mobile/desktop viewports (`320px`–`1440px`), Axe WCAG 2.1/2.2 AA accessibility, HTTP security/noindex headers, API validation/CSRF/price-privacy rejections, and role redirect boundaries.
- **Tier 2 — Live-Backend Role Sign-In UI Specs & Service-Level Role Integration (`Vitest`):**
  - `tests/e2e/phase36/role-workflows-backend.spec.ts` checks for `.env.local` live Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) + provisioned QA accounts (`QA_CUSTOMER_EMAIL`, `QA_SHOP_EMAIL`, `QA_ADMIN_EMAIL`). When absent, Playwright marks those 3 live-UI specs **Skipped** rather than mocking auth or bypassing RBAC.
  - Complete role-scoped business mutations & cross-tenant isolation remain continuously verified by **27 Vitest suites (`110/110` tests)** using deterministic in-memory `SupabaseClient<Database>` doubles.
