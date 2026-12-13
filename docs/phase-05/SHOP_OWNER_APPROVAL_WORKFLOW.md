# Phase 05 – Shop Owner Approval Workflow & Tenant Isolation

**Date:** 2026-12-11  
**Scope:** Task 2 (7-Stage Onboarding Workflow) & Task 5 (Shop-Level Data Isolation).

---

## 1. Seven-Stage Shop Owner Onboarding & Approval State Machine

```mermaid
stateDiagram-v2
    [*] --> InviteOrApply: "1. Invite Token or /shop/apply"
    InviteOrApply --> AccountReady: "2. User Account Created / Signed In"
    AccountReady --> PendingApproval: "3. Submit Shop Profile & Docs"
    PendingApproval --> Approved: "4-6. Super Admin Approves (RPC + Audit)"
    PendingApproval --> Rejected: "4-5. Super Admin Rejects (Reason Required)"
    Rejected --> PendingApproval: "Resubmit Updated Shop Details"
    Approved --> ActiveDashboard: "7. Operational /shop/* Access Unlocked"
    Approved --> Suspended: "Admin Suspends (Reason Required)"
    Suspended --> Approved: "Admin Reactivates"
```

### Step-by-Step Specification (`Task 2`)

| Step | Action | Security & Backend Enforcement |
| :---: | :--- | :--- |
| **1** | **Shop Owner Invitation or Registration Request** | Prospective owner either clicks a time-limited Admin invite URL (`/shop/apply?invite=<token>`, validated against `SHA-256(token)` in `shop_invitations` where `status = 'PENDING' AND expires_at > NOW()`) OR submits a self-registration request on `/shop/apply` (`UD-03`). |
| **2** | **User Account Creation** | Registers credentials via Supabase Auth (or signs into existing non-admin account), setting `profiles.role = 'SHOP_OWNER'` strictly via controlled onboarding server handler/RPC (never via raw signup metadata). |
| **3** | **Shop Details Submission** | Submits `shopName`, `legalBusinessName`, `gstOrRegNo`, `contactEmail`, `contactPhone`, E.164 `whatsappNumber`, physical address, `serviceAreas`, `fulfillmentModes`, and verification documents uploaded to private `shop-verification-docs` bucket. Server inserts `shops` with `approval_status = 'PENDING_APPROVAL'` and `shop_members` (`OWNER`, `is_active = false` or gated by shop status). |
| **4** | **Admin Review** | Application appears in Super Admin queue (`/admin/shops?status=PENDING_APPROVAL`) with signed 5-min URLs to inspect verification docs. |
| **5** | **Approval or Rejection** | Super Admin runs `rpc.review_shop_application()`: **Approve** sets `approval_status = 'APPROVED'`, `reviewed_by_admin_id`, `reviewed_at`, activates `shop_members`, and writes `audit_logs`. **Reject** requires non-empty `rejection_reason` and writes `audit_logs`. |
| **6** | **Account Activation & Notification** | System sends approval/rejection email/in-app notification (`notifications` table). Approved shop immediately becomes discoverable to Customers (`CUST-04`). |
| **7** | **Shop Dashboard Access** | On login or refresh, Middleware and `requireApprovedShop()` verify `shops.approval_status === 'APPROVED' && is_active === true`, unlocking `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, and `/shop/reports`. |

---

## 2. Unapproved Shop Owner Lockout Guarantees

- **UI Route Gate:** Any authenticated `SHOP_OWNER` whose shop is `PENDING_APPROVAL`, `REJECTED`, or `SUSPENDED` is automatically redirected from `/shop/dashboard` (and all operational `/shop/*` routes) to `/shop/pending`, which displays only their current status banner, rejection/suspension reason, and read-only application summary.
- **API & RLS Gate:** Every `/api/v1/shop/*` operational endpoint returns `403 SHOP_NOT_APPROVED` (or `403 SHOP_SUSPENDED`), and PostgreSQL RLS helper `is_approved_shop_member(shop_id)` evaluates to `false`, blocking database reads/writes on `shop_components`, `shop_component_commercials`, `enquiries`, `enquiry_internal_notes`, and `shop_members`.

---

## 3. Shop-Level Data Isolation Strategy (`Task 5`)

1. **No Client-Supplied `shop_id` Trust:** All `/api/v1/shop/*` endpoints ignore any `shopId` query/body override and derive `authorizedShopId` exclusively from `auth.uid()` joined against `shops` / `shop_members`.
2. **Enquiries & Customer Records Isolation:**
   - Shop A (`shop_a_id`) querying `/api/v1/shop/enquiries` or `/api/v1/shop/customers/:customerId` executes `WHERE shop_id = shop_a_id`.
   - Even if Customer X also sent an enquiry to Shop B, Shop A sees **zero** record of Customer X's interactions with Shop B.
3. **Private Notes & Business Data Isolation:**
   - `enquiry_internal_notes` and `shop_component_commercials` enforce `shop_id` ownership in **both** API queries and PostgreSQL RLS.
   - Storage bucket `shop-branding` enforces `(storage.foldername(name))[1] = ownShopId::text` so Shop A cannot overwrite or delete Shop B's logo/banner.
4. **404 Masking on Cross-Tenant IDs:** Requesting `/api/v1/shop/enquiries/<shopB_enquiry_id>` returns `404 NOT_FOUND` (not `403` revealing that the UUID exists in another shop).
