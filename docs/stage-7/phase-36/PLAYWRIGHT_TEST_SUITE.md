# BuildMyRig – Playwright Test Suite Catalog

## Suite Organization (`tests/e2e/`)

### Phase 11–35 Existing Feature & Security Specs (23 Spec Files)
- `foundation.spec.ts`, `phase12-auth.spec.ts` – `phase35-integration.spec.ts`: cover health endpoints, auth route redirects, privilege escalation blocks, price-guard API checks, mobile/desktop responsiveness (`320px`–`1440px`), Core Web Vitals (`CLS`/`LCP`), and `@axe-core/playwright` WCAG 2.1/2.2 AA audits.

### Phase 36 Modular End-to-End Suites (`tests/e2e/phase36/`)
1. **[customer-journeys.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase36/customer-journeys.spec.ts):** Complete end-to-end public customer flow (`/` -> `/search` -> `/shops` -> `/components` -> `/builder` -> `/visualizer` -> `/compare`) with PNG screenshots & Playwright trace zip capture (`1 passed`).
2. **[role-rbac-negative.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase36/role-rbac-negative.spec.ts):** Exhaustive multi-role route protection (`NEG-RBAC-01`), malformed payload / CSRF / 404 / price-guard negative checks (`NEG-API-01`), and simulated network failure + login validation UI recovery (`NEG-UI-01`) (`3 passed`).
3. **[role-workflows-backend.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase36/role-workflows-backend.spec.ts):** Credential-gated authenticated browser journeys (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) requiring live Supabase `.env.local` + QA accounts (`3 skipped` transparently when unconfigured).

## Captured Trace Artifacts (`test-results/`)
- `test-results/phase36-customer-journeys--fc6b1-ompare-with-visual-evidence-chromium/trace.zip`
- `test-results/phase36-role-rbac-negative-12250-directs-and-noindex-headers-chromium/trace.zip`
- `test-results/phase36-role-rbac-negative-9770e-d-API-mutations-fail-safely-chromium/trace.zip`
- `test-results/phase36-role-rbac-negative-a48fc-graceful-recoverable-states-chromium/trace.zip`
