# BuildMyRig – Phase 23 Testing & Verification Report

Verified after the final edits on `2026-12-12` inside `d:\My Project\BuildMyRig\`.

## 1. Automated Verification Summary

| Check / Suite | Command | Scope & Conditions | Result |
| --- | --- | --- | --- |
| Code Formatting | `npm run format:check` | Prettier check across all `src/` and `tests/` files | Passed (exit `0`) |
| TypeScript & Route Types | `npm run typecheck` | `next typegen && tsc --noEmit` | Passed (exit `0`) |
| ESLint | `npm run lint` | Entire workspace | Passed (exit `0`) |
| Unit & Service Integration Tests | `npm run test` (`vitest run`) | All `15` test files (`68` tests) using deterministic mock Supabase state | **15 files passed, 68/68 tests passed** (`4.05s`) |
| Production Next.js Build | `npm run build` | Next.js `16.5.0` Turbopack, `63/63` routes compiled including `/my-builds/[id]/submit`, `/my-enquiries/[id]`, `/api/v1/enquiries`, `/api/v1/enquiries/[id]` | Passed (exit `0`) |
| Playwright E2E + Axe Accessibility | `npm run test:e2e` | All `13` E2E specs (`40` tests) on headless Chromium against local production build (`.env.local` absent in CI -> verifies auth redirects, `401`/`403`/`503` fail-closed guards, zero horizontal overflow across 8 viewports, and WCAG 2.1 AA) | **40/40 passed** (`1.1m`) |

## 2. Phase 23 Unit Test Coverage ([phase23-enquiry.test.ts](file:///d:/My%20Project/BuildMyRig/tests/unit/phase23-enquiry.test.ts))

All `3` test suites passed:
1. **Unique CSPRNG Reference Generation:** Confirmed `40/40` generated codes match `^BMR-ENQ-\d{4}-[2-9A-HJ-NP-Z]{6,8}$` with zero duplicates.
2. **Atomic Enquiry Creation & Idempotency:** Verified `createCustomerEnquiry()` stores status `NEW`, `whatsappUrlGeneratedAt: null`, `whatsappOpenedAt: null`, 6 normalized `enquiry_items`, initial `enquiry_status_history` (`fromStatus: null -> toStatus: "NEW"`), `enquiry_activities` (`"ENQUIRY_CREATED"`), `audit_logs`, and shop notification, replays identically (`idempotentReplay: true`) on matching `idempotencyKey` without duplicates, and supports lookup via both UUID and `enquiryNo` with zero commercial keys (`findForbiddenCommercialKeys`).
3. **Validation, Error Recovery, Isolation & Privacy:** Verified GPU clearance blockers prevent enquiry creation while preserving `customer_requirements` on `pc_builds`, manual-review builds require `acknowledgeManualReview: true`, Customer B and Shop Owner contexts are denied access to Customer A's builds & enquiries, client spoof keys (`status`, `enquiryNo`) are rejected, and commercial pricing keys fail validation.

## 3. Phase 23 E2E Coverage ([phase23-enquiry.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase23-enquiry.spec.ts))

Both Chromium specs passed:
- Unauthenticated calls to `/my-builds/[id]/submit`, `/my-enquiries`, and `/my-enquiries/[id]` redirect `307` to `/login`; `/api/v1/enquiries` and `/api/v1/enquiries/[id]` fail safely (`>= 400`) without commercial data leaks.
- Zero horizontal scroll overflow verified across `320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, and `1440px` viewports, and zero severe Axe WCAG 2.1 AA violations at `390x844`.
