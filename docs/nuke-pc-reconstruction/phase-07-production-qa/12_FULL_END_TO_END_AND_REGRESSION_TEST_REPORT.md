# Stage 12 — Full End-to-End & Regression Test Report

## A. Unit & Concurrency Tests (`npm run test` — Vitest v5.1.2)
- **Test Files:** `30` passed (`30` total).
- **Total Tests:** `122` passed, `0` failed, `0` skipped.
- **Coverage Areas:** Authentication permissions, commercial price-guard, shop/admin API isolation, PC compatibility engine & PSU sizing, WhatsApp message builder, enquiry lifecycle state machine, stock movement concurrency/reservation checks, comparisons/recommendations, review eligibility, search ranking, error scrubbing.

## B. Playwright E2E Regression Suite (`npm run test:e2e -- --workers=1`)
- **Total Scenarios Executed:** `95` specs across Chrome (`playwright.config.ts`).
  - **Passed:** **`92`**
  - **Failed:** **`0`**
  - **Skipped:** **`3`** (`tests/e2e/phase36/role-workflows-backend.spec.ts`: `AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01` — skipped due to absent `.env.local` staging Supabase credentials).
- **Verified Regression Suites:**
  - `foundation.spec.ts`: Health safety, 8-width responsiveness, mobile inputs, Axe AA (`11/11` passed).
  - `phase3-navigation.spec.ts`, `phase4-homepage.spec.ts`, `phase5-motion-3d.spec.ts`: Desktop floating nav, Mobile Build Dock, 7-section homepage cadence, GSAP reduced-motion safety, 0-canvas initial load, Power On / GPU / Exploded / Power Off (`100%` passed).
  - `phase6-portals-qa.spec.ts` & `phase7-production-qa.spec.ts`: 17-viewport responsive check, WCAG 2.2 AA Light & Dark verification, security headers, API commercial privacy check, INP responsiveness, keyboard trap safety, 2-cycle Three.js mount/unmount teardown (`100%` passed).
  - Negative Role & Security E2E (`phase12`–`phase15`, `phase36/role-rbac-negative.spec.ts`, `phase37-security.spec.ts`): Protected routes redirect cleanly and unauthenticated/cross-role APIs return 401/403 (`100%` passed).

## C. Classification of Limitations & Non-Run Paths
- **Missing Staging Credentials (Environment Limitation):** Live authenticated PostgreSQL round-trip workflows (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) skipped cleanly offline; must execute against staging Supabase in CI.
- **Cross-Browser Limitation:** Firefox (`firefox-1572`) and WebKit (`webkit-2388`) local binaries mismatch pinned `@playwright/test@1.65.2`; only Chromium (`channel: "chrome"`) verified end-to-end here.
