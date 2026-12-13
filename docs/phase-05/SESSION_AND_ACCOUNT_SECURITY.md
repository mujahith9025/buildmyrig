# Phase 05 – Session, Account Security & Hardening Specification

**Date:** 2026-12-11  
**Scope:** Session handling, suspended/expired token behavior, sensitive-action confirmation, account recovery, rate limiting, and sanitized error handling.

---

## 1. Session Lifecycle & Cookie Security

- **Token Storage (`@supabase/ssr`):**
  - Access JWT (short-lived, e.g. `1 hour` or Supabase default) and Refresh Token live exclusively inside **`HttpOnly; Secure; SameSite=Lax`** cookies.
  - **Zero `localStorage` or `sessionStorage` auth tokens** (eliminating NukePC's XSS token-harvesting risk).
- **Authoritative Token Verification:**
  - Server middleware, Server Components, and `/api/v1/*` handlers **always** call `supabase.auth.getUser()` (verifies signature and active session against Supabase Auth server) rather than trusting raw `getSession()` cookie payloads.
- **Refresh Rotation & Reuse Detection:**
  - Supabase refresh token rotation issues a new refresh token on each refresh and invalidates the token family if a previously used refresh token is replayed.
- **Session Expiration Handling:**
  - Expired access tokens refresh silently via Edge Middleware when a valid refresh cookie exists.
  - When refresh fails or session is revoked/expired:
    - Protected web pages clear auth cookies and redirect cleanly to `/login?reason=session_expired&prevRoute=...` (preserving local builder draft if applicable).
    - Protected API routes (`/api/v1/*`) return `401 UNAUTHENTICATED` (`{ error: { code: "UNAUTHENTICATED", message: "Session expired. Please sign in again.", requestId } }`).

---

## 2. Suspended & Deactivated Account Enforcement

1. **Immediate Enforcement:** When a `SUPER_ADMIN` changes `profiles.account_status` to `SUSPENDED` or `DEACTIVATED`:
   - `adminService` invokes `supabase.auth.admin.signOut(userId, 'global')` (via server-only `service_role` inside `review/suspend` handler) to revoke active sessions.
   - Even before JWT expiry, `profiles.account_status = 'ACTIVE'` is checked by `authGuard.ts` and PostgreSQL RLS helper functions (`current_app_role()`, `is_super_admin()`, `is_approved_shop_member()`).
2. **Login Block:** Attempting to sign in with a `SUSPENDED` account clears cookies and returns `403 ACCOUNT_SUSPENDED` (`"Your account has been suspended. Contact support for assistance."`), without revealing sensitive internal audit reasons unless configured.

---

## 3. Sensitive Admin Action Confirmation & Auditability (`Task 3`)

- **MFA (`TOTP` AAL2):** `SUPER_ADMIN` accounts require `aal2` verified via Supabase MFA (`mfa.challengeAndVerify`) before `/admin/*` pages or `/api/v1/admin/*` endpoints execute.
- **Step-Up / Explicit Confirmation for Destructive or High-Privilege Actions:**
  - Approving/Suspending a Shop (`ADM-03`, `ADM-04`), changing a User's role/status (`ADM-05`, `ADM-11`), archiving a Master Component (`ADM-07`), or updating `platform_settings` (`ADM-12`) requires:
    1. Explicit UI confirmation dialog (including mandatory written reason on Reject/Suspend).
    2. Fresh `aal2` session verification (or password/TOTP step-up if session auth time exceeds `15 minutes`).
    3. Atomic write to immutable `audit_logs` (`actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_state`, `after_state`, `ip_hash`).

---

## 4. Account Recovery Rules per Role

| Role | Self-Service Recovery | MFA / Escalation Protection |
| :--- | :--- | :--- |
| **`CUSTOMER`** | Email recovery link (`/forgot-password`) → single-use token → new password + revoke other sessions. | Rate-limited (`5 req / 15 min`); generic response preventing email enumeration (`"If an account exists, a reset email was sent"`). |
| **`SHOP_OWNER`** | Email password recovery via `/forgot-password`. | Changing registered business WhatsApp number or payout/contact email sends security notification and writes `audit_logs`. |
| **`SUPER_ADMIN`** | Email password reset **does NOT bypass `TOTP` MFA**. | Requires valid TOTP / backup recovery codes; full lockout requires out-of-band verified infrastructure admin intervention via Supabase Console, logged in `audit_logs`. |

---

## 5. Transport, CSRF & Input Hardening

- **CSRF Defense:** `SameSite=Lax` cookies + strict `Origin` / `Referer` header verification on all state-changing `POST`/`PATCH`/`PUT`/`DELETE` `/api/v1/*` routes (while safely supporting `Authorization: Bearer` tokens for future mobile clients).
- **Brute-Force Rate Limiting:** Auth login, signup, password reset, and shop application endpoints enforced via sliding-window limiter (`429 RATE_LIMITED` + `retryAfterSeconds`).
- **Sanitized Error Responses:** API errors never return raw PostgreSQL error strings, RLS internal table names, stack traces, or hidden pricing fields.
