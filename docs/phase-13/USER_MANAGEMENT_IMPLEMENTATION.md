# Phase 13 – Super Admin User Management Implementation

## 1. User Directory & Inspection (`/admin/users`, `GET /api/v1/admin/users`)

- **UI Component:** `src/components/admin/admin-users-client.tsx` (`AdminUsersClient`) + `src/app/(admin)/admin/users/page.tsx`.
- **Filter & Search Capabilities:**
  - Role tabs (`ALL`, `CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`).
  - Account status dropdown (`ALL`, `ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, `DEACTIVATED`).
  - Search across `full_name`, `email`, `phone`, and user `id` UUID.
  - Displays linked shop summary and direct link to `/admin/shops/[id]` for `SHOP_OWNER` records.

---

## 2. Controlled Status & Role Governance

- **Account Suspension / Reactivation (`PATCH /api/v1/admin/users/[id]/status`):**
  - Requires mandatory `reason` (`>= 5` chars).
  - Self-protection: admins cannot suspend their own account (`409 CONFLICT`).
  - Last-admin guard (`assertNotLastActiveAdmin`): prevents suspending the final active `SUPER_ADMIN` (`409 CONFLICT`).
  - Suspension invokes `admin.auth.admin.signOut(targetUserId, "global")` best-effort to revoke active sessions, logs `USER_SUSPENDED` / `USER_REACTIVATED`, and inserts a user notification.
- **Controlled Role Changes (`PATCH /api/v1/admin/users/[id]/role`):**
  - Requires mandatory justification `reason` (`>= 5` chars).
  - Prevents admin self-demotion and final `SUPER_ADMIN` demotion (`409 CONFLICT`).
  - Records `USER_ROLE_CHANGED` in `audit_logs` with full `before_state` and `after_state`.
- **DB Trigger Enforcement:** `guard_profile_privileged_columns()` blocks non-admin / client modifications to `role` or `account_status`.
