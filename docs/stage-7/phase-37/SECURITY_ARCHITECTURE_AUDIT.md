# BuildMyRig – Phase 37 Security Architecture Audit

## Audited Domains

1. **Authentication & Session Management (`supabase/ssr`, `src/lib/supabase/middleware.ts`, `src/lib/auth/guards.ts`)**
   - Uses HttpOnly cookie-backed Supabase SSR sessions (`getUser()` server-verified; never trusts `getSession()` or client headers).
   - Edge/proxy middleware (`updateSession`) enforces role & approval redirects, detects stale/expired auth cookies (`reason=session_expired`), and blocks `SUSPENDED` / `DEACTIVATED` profiles immediately.
   - Public auth registration (`POST /api/v1/auth/register`) rejects any `role !== "CUSTOMER"` payload (`403 FORBIDDEN`).
   - Open redirect prevention verified in `sanitizeRedirectPath` & `resolvePostLoginRedirect` (`src/lib/auth/redirects.ts`), hardened in Phase 37 against control characters (`\r\n`) and backslash variants (`/\`).

2. **Secret & Server-Only Hygiene (`src/lib/env.ts`, `src/lib/supabase/admin.ts`)**
   - `SUPABASE_SERVICE_ROLE_KEY` is read strictly via `getServerSupabaseServiceRoleKey()`, which explicitly throws if `typeof window !== "undefined"`.
   - Service modules import `"server-only"` (`tests/mocks/server-only.ts` in Vitest only).
   - Playwright `SEC-E2E-03` verified `0` occurrences of privileged secret keys inside client JS bundles (`/_next/static/`).

3. **HTTP Security Headers & Upload Validation (`next.config.ts`, `src/lib/storage/image-validation.ts`)**
   - Enforces `poweredByHeader: false`, CSP (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.
   - File uploads validate declared MIME type (`image/jpeg`, `image/png`, `image/webp`), byte size (`<= 2 MB`), and binary header magic signatures (`detectImageFormat`), blocking disguised HTML/JS payloads.
