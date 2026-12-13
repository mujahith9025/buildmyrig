# Phase 13 – Shop Approval & Account Activation Implementation

## 1. Admin Approval Queue & Inspection UI

- **Queue Console (`/admin/shops`):** Status tabs (`ALL`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `SUSPENDED`), text search across shop name, city, GST, and owner email (`GET /api/v1/admin/shops`).
- **Detail & Governance Console (`/admin/shops/[id]`, `src/components/admin/admin-shop-detail-client.tsx`):**
  - Displays shop business details, owner account metadata, active rejection/info/suspension alerts, lifecycle actions, and immutable chronological history.

---

## 2. Lifecycle Actions (`POST /api/v1/admin/shops/[id]/review`)

| Action | Validation & Completeness Checks | State Mutations |
| --- | --- | --- |
| `APPROVE` | Verifies shop exists, owner account is not suspended/deactivated, and required fields (`name`, `contact_email`, `contact_phone`, `whatsapp_number`, `address_line1`, `city`, `pincode`) are non-empty | Updates `shops.approval_status = 'APPROVED'`, `is_active = true`, `reviewed_by_admin_id`, `reviewed_at`; activates owner profile (`role = 'SHOP_OWNER'`, `ACTIVE`); creates/activates `shop_members` (`OWNER`, `is_active = true`) |
| `REQUEST_INFO` | Requires `reason` (`>= 5` chars) | Keeps `PENDING_APPROVAL`, records `info_request_note` and `info_requested_at` shown on `/shop/pending` |
| `REJECT` | Requires `reason` (`>= 5` chars) | Sets `approval_status = 'REJECTED'`, `is_active = false`, `rejection_reason`, disables `shop_members` |
| `SUSPEND` | Requires `reason` (`>= 5` chars) | Sets `approval_status = 'SUSPENDED'`, `is_active = false`, `suspension_reason`, `suspended_at`, `suspended_by_admin_id`, disables `shop_members` |
| `REACTIVATE` | Enforces prior status `=== 'SUSPENDED'` | Restores `APPROVED`, `is_active = true`, clears `suspension_reason`, records `reactivated_at` and `reactivated_by_admin_id`, restores `shop_members` |

All transitions append immutable entries to `audit_logs` and notify the shop owner via `dispatchNotification()`.
