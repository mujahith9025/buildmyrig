# Phase 12 – Authentication Security Architecture

## 1. Session & Credential Hygiene

- **Cookies:** `@supabase/ssr` manages short-lived access JWTs and rotating refresh tokens via `HttpOnly` server cookies. No credentials or tokens are stored in `localStorage` or `sessionStorage`.
- **Passwords:** Handled exclusively by Supabase Auth (hashed server-side; never logged or stored in PostgreSQL `public` tables). `scrubRecord()` in `src/lib/logger.ts` automatically replaces any `password`, `token`, `secret`, `servicerole`, `phone`, or `email` log fields with `[REDACTED]`.
- **Session Expiration Handling:** Missing/expired cookies refresh seamlessly when a valid refresh token exists; otherwise `updateSession()` clears access and redirects protected views to login with `reason=session_expired`, while protected APIs return `401 UNAUTHENTICATED`.

---

## 2. CSRF, Rate Limiting & Privilege Isolation

| Control | File | Behavior |
| --- | --- | --- |
| **Same-Origin Check** | `src/lib/security/csrf.ts` | `assertSameOrigin(request)` rejects state-changing cookie requests whose `Origin` header mismatches the application origin (`403 FORBIDDEN`) |
| **Sliding-Window Rate Limiter** | `src/lib/security/rate-limit.ts` | Limits `/api/v1/auth/register` (`5 / 15m`), `/login` (`10 / 15m`), `/forgot-password` (`5 / 15m`), `/shop-apply` (`5 / 30m`), and `/change-password` (`5 / 15m`), returning `429 RATE_LIMITED` + `retryAfterSeconds` *(Note: pair with Redis/KV in multi-region production)* |
| **Client Privilege Rejection** | `src/lib/validation/auth.ts` | `assertNoPrivilegedKeys()` throws `403 FORBIDDEN` if `role`, `account_status`, or `approval_status` keys are injected |
| **PostgreSQL RLS & Triggers** | `supabase/migrations/0002_phase12_auth_profiles_rls.sql` | `guard_profile_privileged_columns()`, `guard_shop_approval_columns()`, `handle_new_user()`, and `ENABLE ROW LEVEL SECURITY` deny unauthorized reads/escalations at DB level |
| **Generic Recovery Response** | `src/services/auth.service.ts` | `requestPasswordRecovery()` returns a uniform neutral message preventing account email enumeration |
| **Safe Errors** | `src/lib/api/response.ts` | Redacts raw PostgreSQL internals and stack traces behind structured `AppError` envelopes |
