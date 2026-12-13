# Phase 10 – Admin User Management Design (`/admin/users`)

**Date:** 2026-12-11  
**Scope:** Task 4 — Customer, Shop Owner, and Admin account management, search/filters, status controls, activity overview, and strictly authorized role changes.

---

## 1. User Directory (`/admin/users`)

- **Role Tabs:** `All Users` | `Customers` | `Shop Owners` | `Admins`.
- **Search & Filters:**
  - Search by `full_name`, `email`, `phone`, or `user UUID`.
  - Filter by `account_status` (`ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, `DEACTIVATED`), `Email Verified` (`Yes/No`), and `Joined Date`.
- **Table / Mobile Card Fields:** Name, Email, Role Badge, Account Status Badge, Linked Shop (if `SHOP_OWNER`), Joined Date, Last Active / Verification status, and `"Inspect"` button.

---

## 2. User Detail Drawer & Authorized Actions

1. **Identity & Verification Card:** Full name, email (`email_verified_at`), phone (`phone_verified_at`), default city/state, `accepted_terms_at`.
2. **Account Activity Summary:**
   - If `CUSTOMER`: Total saved builds (`pc_builds`), total enquiries submitted (`enquiries`), recent activity timestamps.
   - If `SHOP_OWNER`: Linked `shops` record with direct link to `/admin/shops/[id]`.
   - If `SUPER_ADMIN`: MFA status (`TOTP Enrolled ✓`), recent `audit_logs` actions performed.
3. **Account Status Controls (`Suspend` / `Activate`):**
   - **`Suspend Account`:** Step-up confirmation + mandatory reason → updates `profiles.account_status = 'SUSPENDED'`, revokes active Supabase sessions globally, writes `audit_logs`.
   - **`Activate Account`:** Restores `ACTIVE` status + writes `audit_logs`.
   - **Self-Protection Guard:** Admin cannot suspend their own currently logged-in account or the last active `SUPER_ADMIN`.
4. **Authorized Role Management:**
   - **Role Change (`CUSTOMER ↔ SHOP_OWNER` or promoting/demoting `SUPER_ADMIN`):**
     - Requires explicit `"Change User Role"` modal with **TOTP MFA / password step-up confirmation**, mandatory justification note, and warning explaining permission impact.
     - Automatically triggers `audit_logs` (`action: 'USER_ROLE_CHANGED'`, `before_state`, `after_state`).
     - Cannot demote the final `SUPER_ADMIN` account (`409 LAST_ADMIN_PROTECTED`).
