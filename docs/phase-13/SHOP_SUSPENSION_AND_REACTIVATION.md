# Phase 13 – Shop Rejection, Suspension & Reactivation

## 1. Tracked Governance Fields (`supabase/migrations/0003_phase13_admin_notifications.sql`)

| Field (`public.shops`) | Populated Action | Visibility & Security Enforcement |
| --- | --- | --- |
| `rejection_reason` | `REJECT` | Displayed to applicant on `/shop/pending`; protected by `guard_shop_approval_columns()` |
| `info_request_note`, `info_requested_at` | `REQUEST_INFO` | Displayed to applicant on `/shop/pending` while `PENDING_APPROVAL` remains active |
| `suspension_reason`, `suspended_at`, `suspended_by_admin_id` | `SUSPEND` | Disables `is_active`, revokes `shop_members.is_active`, blocks `/shop/dashboard` & customer shop discovery |
| `reactivated_at`, `reactivated_by_admin_id` | `REACTIVATE` | Restores `APPROVED` + `is_active = true` + `shop_members.is_active = true`; prior suspension/reactivation history remains preserved in `audit_logs` and timestamp columns |

---

## 2. Operational Lockout Guarantees

1. **Proxy & Page Lockout (`src/lib/supabase/middleware.ts`, `src/lib/auth/page-guards.ts`):**
   - `SHOP_OWNER` with `approval_status = 'SUSPENDED'` or `'REJECTED'` trying to visit `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, `/shop/profile`, `/shop/reports`, or `/shop/settings` is redirected strictly to `/shop/pending`.
2. **PostgreSQL RLS Lockout:**
   - `is_approved_shop_member(shop_id)` requires `s.approval_status = 'APPROVED' AND s.is_active = TRUE AND s.deleted_at IS NULL`.
   - Public `shops` policy hides unapproved and suspended shops from customer browsing.
