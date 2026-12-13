# Phase 12 – Customer Authentication

**Identity Provider:** Supabase Auth (`@supabase/ssr` `HttpOnly` cookies)  
**Implemented Auth Method:** Email + Password + Email Verification (no unapproved OTP or external OAuth providers added)

---

## 1. Customer Registration (`/register`, `POST /api/v1/auth/register`)

- **UI Component:** `src/components/auth/customer-register-form.tsx` (`CustomerRegisterForm`)
- **Validation (`customerRegisterSchema` in `src/lib/validation/auth.ts`):**
  - `fullName`: trimmed `2..120` chars.
  - `email`: normalized lowercase email format.
  - `phone`: 10-digit Indian mobile numbers normalized to `+91XXXXXXXXXX`; validated against E.164 format (`^\+[1-9]\d{9,14}$`).
  - `password`: minimum `8` characters, must include at least one letter and one number.
  - `city`, `state` (optional), `pincode` (optional), `acceptedTerms: true`.
- **Duplicate Prevention & Security:**
  - `assertNoPrivilegedKeys()` rejects client payloads injecting `role`, `account_status`, or `approval_status` with HTTP `403 FORBIDDEN`.
  - `registerCustomer()` checks both Supabase duplicate-registration errors and obfuscated empty `identities: []` arrays, returning HTTP `409 EMAIL_ALREADY_REGISTERED`.
  - PostgreSQL `handle_new_user()` trigger forces `profiles.role = 'CUSTOMER'` regardless of signup metadata.

---

## 2. Customer Login, Logout & Recovery

- **Login (`/login`, `POST /api/v1/auth/login`):**
  - `LoginForm` (`portalRole="CUSTOMER"`) submits email + password cleanly.
  - Returns safe feedback (`401 UNAUTHENTICATED` for invalid credentials, `403 EMAIL_NOT_VERIFIED` when email confirmation is pending, `403 ACCOUNT_SUSPENDED` when suspended/deactivated).
- **Email Verification & PKCE Callback (`GET /auth/callback`):**
  - Exchanges auth `code` via `supabase.auth.exchangeCodeForSession(code)` and updates `profiles.email_verified_at`.
  - Sanitizes `?next=` to prevent open redirects.
- **Password Recovery (`/forgot-password`, `/reset-password`):**
  - `POST /api/v1/auth/forgot-password` dispatches recovery emails with generic non-enumerating responses (`"If an account exists for that email address, a password recovery link has been sent."`).
  - `POST /api/v1/auth/reset-password` requires a valid recovery session and signs out other active devices (`scope: "others"`).
- **Logout (`POST /api/v1/auth/logout`, `LogoutButton`):**
  - Supports `scope: "local"` (current browser) and `scope: "global"` (all devices from Account Settings).
