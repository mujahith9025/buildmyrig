# Phase 12 – Super Admin Authentication

## 1. Controlled Administrative Provisioning

- Public registration (`/register`, `/shop/apply`, `handle_new_user()` SQL trigger) strictly forbids creating or escalating to `SUPER_ADMIN`.
- Client payloads containing `role`, `account_status`, or `approval_status` are blocked both at API entry (`assertNoPrivilegedKeys()` -> `403 FORBIDDEN`) and in PostgreSQL (`guard_profile_privileged_columns()` trigger).
- Initial `SUPER_ADMIN` accounts are provisioned solely through controlled server/SQL operations (`service_role`).

---

## 2. Dedicated Admin Portal (`/admin/login`) & Verification

- Isolated login screen rendered with `robots: { index: false, follow: false }` metadata (`src/app/(auth)/admin/login/page.tsx`).
- Submits `portalRole: "SUPER_ADMIN"` to `POST /api/v1/auth/login`:
  - `loginWithPassword()` verifies `profiles.role === 'SUPER_ADMIN'` and `profiles.account_status === 'ACTIVE'`.
  - Any `CUSTOMER` or `SHOP_OWNER` attempting to sign in on `/admin/login` is immediately signed out and receives `403 FORBIDDEN`.
- **Two-Tier Admin Protection:**
  1. Request proxy (`src/proxy.ts` -> `updateSession()`) redirects unauthenticated requests from `/admin/*` (excluding `/admin/login`) to `/admin/login?next=...`, and blocks non-`SUPER_ADMIN` roles.
  2. `src/app/(admin)/layout.tsx` enforces `await requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" })` server-side before rendering admin navigation or workspace UI.
- **Note on Admin MFA (`AAL2`):** Per Phase 05 (`SESSION_AND_ACCOUNT_SECURITY.md`), once Supabase project TOTP MFA factors are enabled in live infrastructure, `requireSuperAdmin()` can layer factor verification cleanly without changing route structure.
