# Phase 04 – Row Level Security (RLS) Policies & Role Enforcement

**Date:** 2026-12-11  
**Scope:** Task 8 (Price Privacy) & Task 9 (Database Security) across all `22` BuildMyRig tables.  
**Default Posture:** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` + `FORCE ROW LEVEL SECURITY` where applicable — **deny all unless explicitly permitted**.

---

## 1. Security Helper Functions & Anti-Escalation Triggers

### 1.1 Helper Functions (`SECURITY DEFINER`, `SET search_path = public`)
```sql
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS app_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM profiles WHERE id = auth.uid() AND account_status = 'ACTIVE';
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND account_status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_shop_member(target_shop_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM shops s
    JOIN profiles p ON p.id = auth.uid()
    LEFT JOIN shop_members sm ON sm.shop_id = s.id AND sm.user_id = auth.uid() AND sm.is_active = true
    WHERE s.id = target_shop_id
      AND s.approval_status = 'APPROVED'
      AND s.is_active = true
      AND s.deleted_at IS NULL
      AND p.role = 'SHOP_OWNER'
      AND p.account_status = 'ACTIVE'
      AND (s.owner_user_id = auth.uid() OR sm.id IS NOT NULL)
  );
$$;
```

### 1.2 Anti-Privilege-Escalation Trigger (`profiles` & `shops`)
Prevents any user from elevating `role`, `account_status`, or `shops.approval_status` by tampering with client requests or Supabase `user_metadata`:
```sql
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.account_status IS DISTINCT FROM OLD.account_status) THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Unauthorized modification of role or account_status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
```
*(Same trigger pattern applied to `shops.approval_status`, `reviewed_by_admin_id`, and `reviewed_at`.)*

---

## 2. Table-by-Table RLS Policy Matrix

| Table | `ANON` / `CUSTOMER` Policies | `SHOP_OWNER` Policies | `SUPER_ADMIN` Policies |
| :--- | :--- | :--- | :--- |
| **`profiles`** | `SELECT`, `UPDATE` own row (`id = auth.uid()`); trigger blocks `role`/`account_status` edits. | `SELECT`, `UPDATE` own row (`id = auth.uid()`). | `SELECT`, `UPDATE` all profiles. |
| **`role_permissions`** | `SELECT` only own role's permissions (or denied). | `SELECT` own role's permissions. | `SELECT`, `INSERT`, `UPDATE`, `DELETE`. |
| **`customer_addresses`** | `SELECT`, `INSERT`, `UPDATE`, `DELETE` where `customer_id = auth.uid()`. | Own personal addresses only (`customer_id = auth.uid()`). | `SELECT` for support/moderation if needed. |
| **`shops`** | `SELECT` **only** where `approval_status = 'APPROVED' AND is_active = true AND deleted_at IS NULL`. | `SELECT` own shop (`owner_user_id = auth.uid()` OR member); `INSERT` initial application (`approval_status = 'PENDING_APPROVAL'`); `UPDATE` own non-approval fields while not `SUSPENDED`. | `SELECT`, `UPDATE` all shops (approval/rejection/suspension). |
| **`shop_members`** | **DENIED.** | `SELECT` members of own shop (`is_approved_shop_member(shop_id)`); `OWNER` manages staff. | `SELECT`, `UPDATE` all memberships. |
| **`shop_invitations`** | **DENIED.** *(Tokens validated server-side via hashed RPC/Route Handler.)* | `SELECT`/`INSERT` `SHOP_STAFF` invites for own approved shop (`OWNER` only). | `SELECT`, `INSERT`, `UPDATE` all invitations. |
| **`component_categories`** & **`components`** & **`component_images`** | `SELECT` where `is_active = true AND deleted_at IS NULL AND approval_status = 'APPROVED'`. | `SELECT` active approved catalogue (+ own pending `submitted_by_shop_id` if `UD-02`). | Full `ALL` (`INSERT`, `UPDATE`, soft-delete). |
| **`compatibility_rules`** | `SELECT` where `is_active = true`. | `SELECT` where `is_active = true`. | Full `ALL`. |
| **`shop_components`** | `SELECT` where `is_enabled = true AND approval_status = 'APPROVED'` AND parent shop is `APPROVED & is_active`. | `ALL` where `is_approved_shop_member(shop_id)`. | `SELECT`, `UPDATE` (component approval). |
| **`shop_component_commercials`** *(Private Costs)* | **EXPLICITLY DENIED (0 policies).** | `ALL` where `is_approved_shop_member(shop_id)`. | **Denied by default** (or read-only only if explicitly authorized in governance policy). |
| **`pc_builds`** & **`pc_build_items`** | `ALL` where `customer_id = auth.uid()` (via `build_id` join for items). | **DENIED.** | `SELECT` for platform analytics/support. |
| **`enquiries`** & **`enquiry_items`** | `SELECT` own (`customer_id = auth.uid()`); `INSERT` only via `rpc.submit_enquiry()`. | `SELECT` & status `UPDATE` only where `is_approved_shop_member(shop_id)`. | `SELECT` all enquiries. |
| **`enquiry_internal_notes`** *(Private Shop Notes/Quotes)* | **EXPLICITLY DENIED (0 policies).** | `ALL` where `is_approved_shop_member(shop_id)`. | `SELECT` only for compliance audit. |
| **`enquiry_status_history`** | `SELECT` on own enquiries (`customer_id = auth.uid()`) excluding internal-only note text via `v_customer_enquiries` or nulling internal notes. | `SELECT`, `INSERT` where `is_approved_shop_member(shop_id)`. | `SELECT` all history. |
| **`notifications`** | `SELECT`, `UPDATE (read_at)` where `user_id = auth.uid()`. | `SELECT`, `UPDATE (read_at)` where `user_id = auth.uid()`. | `SELECT` / system `INSERT`. |
| **`shop_reviews`** | `SELECT` where `moderation_status = 'PUBLISHED'`; `INSERT` own review if customer owns `enquiry_id`. | `SELECT` reviews on own `shop_id`. | `SELECT`, `UPDATE (moderation_status)`. |
| **`audit_logs`** | **DENIED.** | **DENIED.** | `SELECT` only (`UPDATE`/`DELETE` revoked from all roles). |
| **`platform_settings`** | `SELECT` non-sensitive public settings keys only (e.g., `psu_headroom_default`, `maintenance_mode`). | `SELECT` public/shop keys. | `ALL`. |

---

## 3. Supabase Storage Bucket RLS Summary

- `component-media`: Public `SELECT`; `INSERT`/`UPDATE`/`DELETE` restricted to `is_super_admin()`.
- `shop-branding`: Public `SELECT`; `INSERT`/`UPDATE`/`DELETE` restricted to `is_approved_shop_member((storage.foldername(name))[1]::uuid)` or `is_super_admin()`.
- `user-avatars`: Authenticated `SELECT`; write restricted to `(storage.foldername(name))[1] = auth.uid()::text`.
- `shop-verification-docs`: Private bucket (`public = false`); `SELECT`/`INSERT` restricted to uploading `owner_user_id` or `is_super_admin()`.
- `enquiry-attachments`: Private bucket (`public = false`); `SELECT` restricted to owning customer, target `is_approved_shop_member(shop_id)`, or `is_super_admin()`.
