# BuildMyRig – API Security Audit

## Automated Route Handler Inspection (All 101 `/api/v1/**` Routes)

1. **CSRF Protection (`assertSameOrigin`):**
   - Verified 100% of state-mutating route handlers (`POST`, `PUT`, `PATCH`, `DELETE`) invoke `assertSameOrigin(request)`.
   - Phase 37 strengthened `assertSameOrigin` (`src/lib/security/csrf.ts`) to also reject `Sec-Fetch-Site: cross-site` unconditionally (`403`) and validate `Referer` origin whenever `Origin` is stripped/omitted.

2. **Authentication & Role Enforcement:**
   - All `/api/v1/admin/**` routes enforce `requireSuperAdmin()`.
   - All `/api/v1/shop/**` routes enforce `requireShopPermission(...)` scoped strictly to server-resolved `context.shopId`.
   - Protected `/api/v1/builder/builds/**`, `/api/v1/enquiries/**`, `/api/v1/profile/**` (including remediated `/api/v1/profile/deactivate`), `/api/v1/reviews/**`, `/api/v1/notifications/**`, `/api/v1/compare/saved/**`, and `/api/v1/recommendations/decision` enforce `requireRole(["CUSTOMER"])` (or ownership check).

3. **Input Validation, Rate Limiting & Error Safety:**
   - All payloads parse via strict Zod `.strip()` schemas (`src/lib/validation/`) rejecting unknown fields / type confusion (`400 VALIDATION_ERROR`).
   - Phase 37 added `enforceRateLimit` to `auth/reset-password` (`10/min`), `profile/deactivate` (`5/min`), `builder/compatibility` (`60/min`), `builder/draft` (`60/min`), and `components/select-validate` (`60/min`).
   - Unhandled errors pass through `withApiHandler` -> `fail()` returning opaque `INTERNAL_ERROR` messages without stack traces or internal DB credentials.
