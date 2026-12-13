# Phase 05 – BuildMyRig Authentication Architecture

**Document Version:** 1.0 (Phase 05 Specification)  
**Date:** 2026-12-11  
**Identity Provider:** Supabase Auth (`@supabase/ssr` `HttpOnly` Cookie Sessions)  
**Execution Status:** Specification only — no authentication code implemented or accounts created.

---

## 1. Customer Authentication Method Evaluation (`Task 1`)

Because BuildMyRig targets **~95% mobile users** and customer authentication options remain open for final sign-off (`UD-06`), the table below evaluates each available Supabase Auth method objectively:

| Auth Method | Mobile UX & Friction | Cost & Infra Dependency | Security & Fraud Posture | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| **Email + Password + Email Verification** | Familiar; works offline-friendly with mobile password managers; zero SMS cost. | Built into Supabase Auth + custom SMTP (e.g., Resend). | Strong when paired with min `8`-char policy, breach/rate limits, and mandatory email verification. | **Include as Baseline (`P0`)** |
| **Google OAuth 2.0** | **Lowest mobile friction (1–2 taps)**; auto-verifies email & populates display name for profile autofill. | Free; requires Google Cloud OAuth Client ID/Secret in Supabase. | Strong; eliminates password reuse risk. | **Include as Primary Mobile CTA (`P0`)** |
| **Email OTP / Magic Link** | Passwordless 6-digit code in email; avoids forgotten passwords, though switching to mail app on mobile adds slight friction. | Built into Supabase Auth + reliable transactional SMTP. | High; single-use time-limited (`5–10 min`) OTP prevents credential stuffing. | **Optional / Good Passwordless Alternative (`P1`)** |
| **Phone SMS OTP** | Very fast on Indian mobile devices and auto-verifies customer WhatsApp/phone number for shop callbacks. | **Paid per-SMS cost** (MSG91 / Twilio / AWS SNS) + India DLT template registration required. | Vulnerable to SMS pumping attacks without strict IP/captcha rate limiting. | **Defer to Paid SMS Decision (`UD-06` — `P1/P2` unless SMS budget approved)** |

> **Recommended P0 Approach (Pending User Confirmation of `UD-06`):** **Google OAuth 2.0 + Email/Password (with Email Verification)** for frictionless zero-SMS-cost launch, while storing and validating customer `phone` (`E.164` / 10-digit Indian mobile) in Profile Autofill (`CUST-03`) with optional SMS OTP verification activated once an SMS/DLT provider is approved.

---

## 2. Customer Account Workflow

```mermaid
sequenceDiagram
    actor C as Customer (Mobile Browser)
    participant App as Next.js App (/register, /login, /account)
    participant Auth as Supabase Auth
    participant DB as PostgreSQL (profiles)

    C->>App: Submit Register (Email + Password or Google OAuth)
    App->>Auth: signUp() / signInWithOAuth()
    Auth->>DB: Trigger handle_new_user() creates profile (role='CUSTOMER')
    Auth-->>C: Send Email Verification Link / Code
    C->>App: Verify Email -> /auth/callback
    App->>Auth: exchangeCodeForSession() -> Set HttpOnly Cookies
    App->>DB: Check profile completeness (phone, city)
    alt Profile Incomplete
        App-->>C: Prompt Profile Completion (Autofill Setup)
    else Profile Complete
        App-->>C: Redirect to prevRoute (/builder or /account)
    end
```

### Customer Lifecycle Capabilities
1. **Registration (`/register`):** Collects `fullName`, `email`, `password` (or Google OAuth), and explicit Terms & Privacy consent (`accepted_terms_at`). Server trigger forces `role = 'CUSTOMER'`; any client-supplied role fields are ignored.
2. **Login (`/login`):** Authenticates via Email/Password or Google OAuth, preserving any anonymous draft build (`localStorage`) and returning to `prevRoute`. Blocks `SUSPENDED` or `DEACTIVATED` accounts.
3. **Logout:** Calls `supabase.auth.signOut({ scope: 'local' })` (or `'global'` from Account Settings), clears `HttpOnly` auth cookies, and clears non-sensitive UI session state.
4. **Email Verification:** Enforced before submitting enquiries (`ENQ-01`) or editing verified profile email; resend cooldown `60s`.
5. **Password Recovery (`/forgot-password` → `/reset-password`):** Sends single-use recovery link via Supabase Auth; resetting password revokes prior refresh sessions (`scope: 'others'`).
6. **Profile Completion & Editing (`/account`):** Manages `fullName`, `phone`, `default_city`, `default_state`, `default_pincode`, and `customer_addresses` used to auto-fill enquiries (`CUST-03`).
7. **Account Settings (`/account/settings`):** Change password (requires current password verification), view/revoke active sessions ("Sign out all devices"), manage notification preferences, and request account deactivation.

---

## 3. Shop Owner Authentication Overview (Details in `SHOP_OWNER_APPROVAL_WORKFLOW.md`)

1. **Separate Entry Point (`/shop/apply` & `/shop/login`):** Prospective owners register via admin-issued invite token (`shop_invitations`) or shop application request.
2. **Account & Shop Creation:** Creates/verifies `profiles` (`role = 'SHOP_OWNER'` only via controlled shop-onboarding flow/RPC, **never** giving `APPROVED` shop status) and `shops` (`approval_status = 'PENDING_APPROVAL'`).
3. **Approval Gate:** Unapproved (`PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`) owners are routed strictly to `/shop/pending` and denied access to `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, and `/shop/reports` (`403 SHOP_NOT_APPROVED`).

---

## 4. Super Admin Authentication Architecture (`Task 3`)

1. **No Public Self-Registration:** `SUPER_ADMIN` role **can never** be created or assigned via `/register`, `/shop/apply`, OAuth signup, or any client API payload. Initial Super Admins are provisioned exclusively via protected SQL/CLI bootstrap (`service_role`), and additional admins only by an existing `SUPER_ADMIN` with sensitive-action confirmation (`audit_logs` recorded).
2. **Dedicated Admin Login (`/admin/login`):**
   - Clean, isolated admin login screen (`noindex, nofollow`).
   - Enforces **MFA (`TOTP` AAL2)** via Supabase Auth before granting access to `/admin/*` (with enrollment flow on first login for bootstrapped admins).
3. **Administrative Route & API Protection:**
   - Edge Middleware verifies authenticated session + `profiles.role === 'SUPER_ADMIN'` + `account_status === 'ACTIVE'` + `aal === 'aal2'`.
   - Every `/api/v1/admin/*` handler re-verifies `requireSuperAdmin()` via `auth.getUser()` + `profiles` DB query (ignoring `user_metadata`).
4. **Sensitive Action Confirmation & Audit Logging:**
   - High-risk operations (`Approve/Suspend Shop`, `Change User Role/Status`, `Delete/Archive Master Component`, `Modify Platform Settings`) require an explicit confirmation modal (and optional recent password/TOTP re-verification within last `15 min` for role/setting mutations) and write an immutable row to `audit_logs`.
5. **Admin Account Recovery:**
   - Standard self-service password reset alone **cannot** bypass Admin MFA. Recovery requires either saved MFA recovery codes or verified out-of-band Supabase Admin / break-glass `SUPER_ADMIN` intervention, logged in `audit_logs`.

---

## 5. Unresolved Authentication Decisions (Do Not Assume)

| ID | Open Question | Options | Current Architecture Posture |
| :---: | :--- | :--- | :--- |
| **`AUTH-UD-01`** (`UD-06`) | Customer verification method | Email verification only vs Email + SMS Phone OTP | Recommends Google OAuth + Email/Password + Email Verification for P0; SMS OTP pluggable later. |
| **`AUTH-UD-02`** (`UD-01`) | Draft build before login | Allow guest browsing & drafting (`login` at Save/Enquiry) vs login upfront | Architecture supports guest read + draft builder (`localStorage`) with seamless post-login transfer. |
| **`AUTH-UD-03`** (`UD-03`) | Shop Owner onboarding mode | Open application + Admin approval vs Invite-only vs Both | Supports both `shop_invitations` and open `/shop/apply`, always gated by `PENDING_APPROVAL`. |
| **`AUTH-UD-04`** | Mandatory MFA for Shop Owners | Optional for Shop Owners in P0 vs Mandatory TOTP like Super Admin | Recommended mandatory for `SUPER_ADMIN` (`P0`), optional/encouraged for `SHOP_OWNER` (`P1`). |
