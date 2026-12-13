# Phase 05 – User Role Definitions & Multi-Role Trust Model

**Date:** 2026-12-11  
**Scope:** Task 2, Task 3 & Task 4 — Authoritative role taxonomy, status state machines, and server-side trust guarantees.

---

## 1. Core Platform Roles (`app_role` Enum)

| Role | Assignment Mechanism | Primary Interface | Scope & Isolation Boundary |
| :--- | :--- | :--- | :--- |
| **`CUSTOMER`** | Automatic default on public `/register` (`handle_new_user()`) | Mobile-first Customer App (`/`, `/shops`, `/builder`, `/account`, `/my-builds`, `/my-enquiries`) | Accesses public approved shops & zero-price canonical specs; manages only own profile, addresses, saved builds, and enquiries. |
| **`SHOP_OWNER`** | Assigned exclusively via controlled Shop Onboarding (`POST /api/v1/shop/apply` or valid `shop_invitations` redemption) | Shop Owner Dashboard (`/shop/*`) | Operational access **unlocked only when `shops.approval_status = 'APPROVED'`**. Strictly scoped to owned/member `shop_id` records. |
| **`SUPER_ADMIN`** | **Bootstrap SQL / existing `SUPER_ADMIN` only** (never via public signup) | Super Admin Console (`/admin/*`) | Platform-wide governance across shops, users, 18-category catalogue, enquiries, settings, and immutable audit logs. |

---

## 2. Sub-Roles & Status State Machines

### 2.1 Account Status (`profiles.account_status`)
- **`ACTIVE`:** Normal authenticated access permitted within role boundaries.
- **`PENDING_VERIFICATION`:** Account created, awaiting email/OTP verification before protected mutations (e.g., enquiry submission).
- **`SUSPENDED`:** Temporarily blocked by `SUPER_ADMIN`; login and API requests fail (`403 ACCOUNT_SUSPENDED`), existing sessions invalidated.
- **`DEACTIVATED`:** User-requested or admin-closed account; blocked from login while preserving historical `enquiries` integrity.

### 2.2 Shop Approval Status (`shops.approval_status`)
- **`PENDING_APPROVAL`:** Application submitted; Shop Owner sees `/shop/pending` only; shop hidden from customers.
- **`APPROVED`:** Reviewed and activated by `SUPER_ADMIN`; Shop Dashboard unlocked; shop visible in customer discovery (`CUST-04`).
- **`REJECTED`:** Application declined with mandatory `rejection_reason`; Shop Owner sees reason on `/shop/pending` (and may resubmit if allowed).
- **`SUSPENDED`:** Previously approved shop frozen by `SUPER_ADMIN` with `suspension_reason`; hidden from customers immediately; dashboard mutations blocked (`403 SHOP_SUSPENDED`).

### 2.3 Future Shop Staff Sub-Roles (`shop_members.member_role`)
Reserves multi-staff support within a single approved shop without changing `profiles.role`:
- **`OWNER`:** Full shop control (profile, WhatsApp number, inventory, private costs, enquiries, reports, and staff invitations).
- **`MANAGER`** *(Future P2)*: Manages inventory, enquiries, internal notes, and reports; cannot transfer shop ownership or delete the shop.
- **`STAFF`** *(Future P2)*: Views and updates assigned/shop enquiries and stock availability; restricted from private financial margins/reports if configured by `OWNER`.

---

## 3. Anti-Role-Spoofing Rules (Backend & Database Guarantees)

1. **Never Trust Client Role Inputs:** No signup, profile update, or builder API accepts `role`, `account_status`, `approval_status`, or `shop_id` from request JSON/headers to elevate privileges.
2. **Authoritative Lookup on Every Request:** Server middleware and Route Handlers call `supabase.auth.getUser()` (which validates the JWT signature against Supabase Auth, unlike unverified `getSession()`), then query `profiles` (`id = user.id`) directly.
3. **Database Column Guard Triggers:** `guard_profile_privileged_columns()` and `guard_shop_approval_columns()` raise an exception if any non-`service_role`, non-`SUPER_ADMIN` session attempts `UPDATE profiles SET role = 'SUPER_ADMIN'` or `UPDATE shops SET approval_status = 'APPROVED'`.
4. **Ignore User-Editable JWT Metadata:** Supabase `user_metadata` can be modified by a logged-in user via client SDK; BuildMyRig **never** reads permissions from `user_metadata`.
