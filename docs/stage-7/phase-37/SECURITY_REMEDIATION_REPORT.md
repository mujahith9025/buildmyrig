# BuildMyRig – Security Remediation Report

## Controlled Changes Executed

1. **[src/lib/supabase/middleware.ts](file:///d:/My%20Project/BuildMyRig/src/lib/supabase/middleware.ts):** Added `"/shop/reviews"` and `"/shop/search"` to `SHOP_OPERATIONAL_PREFIXES`. Existing SSR page guards (`requirePageAccess`) remain intact as second layer.
2. **[src/lib/security/csrf.ts](file:///d:/My%20Project/BuildMyRig/src/lib/security/csrf.ts):** Upgraded `assertSameOrigin(request)` to enforce `sec-fetch-site === "cross-site"` rejection (`403`) and `Referer` origin fallback verification when `Origin` is absent.
3. **[src/app/api/v1/profile/deactivate/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/profile/deactivate/route.ts):** Restricted deactivation strictly to `requireRole(["CUSTOMER"])` with per-user rate limit (`5/min`).
4. **[src/app/api/v1/auth/reset-password/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/auth/reset-password/route.ts), [builder/compatibility/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/builder/compatibility/route.ts), [builder/draft/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/builder/draft/route.ts), [components/select-validate/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/components/select-validate/route.ts):** Added sliding-window `enforceRateLimit` throttling.
5. **[src/lib/auth/redirects.ts](file:///d:/My%20Project/BuildMyRig/src/lib/auth/redirects.ts):** Rejected `/\\` and ASCII control characters in `sanitizeRedirectPath`.

## Security Regression Proof

- Unit security suite ([tests/unit/phase37-security.test.ts](file:///d:/My%20Project/BuildMyRig/tests/unit/phase37-security.test.ts)): 5/5 tests passed (CSRF `Sec-Fetch-Site` + `Referer`, redirect bypasses, disguised file signature checks, RBAC/rate-limits/price-privacy, browser service-role key guard).
- Playwright live security suite ([tests/e2e/phase37-security.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase37-security.spec.ts)): 3/3 tests passed against the freshly rebuilt Next.js server (security headers, live cross-site & Referer CSRF blocks, `/auth/callback` open redirect block, zero static JS secret leakage).
