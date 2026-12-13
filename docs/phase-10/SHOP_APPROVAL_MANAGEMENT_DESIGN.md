# Phase 10 – Admin Shop Management & Approval Design (`/admin/shops`)

**Date:** 2026-12-11  
**Scope:** Task 3 — Shop lifecycle tabs, invitations, owner/business inspection, approval, rejection, suspension, reactivation, and approval history.

---

## 1. Shop Management Console (`/admin/shops`)

- **Status Tabs:** `All` | `Pending Approval` (with live badge count) | `Approved` | `Rejected` | `Suspended`.
- **Search & Filters:** Search by Shop Name, Owner Email/Name, City, or GST/Registration No; filter by `City / State`, `Fulfillment Mode`, `Active Visibility`.
- **Primary Header Action:** **`+ Invite Shop Owner`** → opens modal sending a `shop_invitations` link (`Target Email`, `Intended Shop Name`, `7-day Expiry`).

---

## 2. Shop Inspection & Lifecycle Actions (`/admin/shops/[id]`)

### Page Sections
1. **Shop Identity & Business Header:** Logo, Name, Slug, `approval_status` badge, `is_active` toggle visibility indicator, City/State, `whatsapp_number` (`E.164`), contact phone/email, and physical address.
2. **Shop Owner Details Card:** Owner `full_name`, `email`, `phone`, `account_status`, registration timestamp, and `shop_members` count.
3. **Verification Documents Viewer:** Lists `verification_doc_paths` from private `shop-verification-docs` bucket with short-lived (`5-min`) signed URL preview/download links.
4. **Operational Snapshot (Read-Only):** Enabled component count (`shop_components`), total enquiries received, recent SLA status.
5. **Lifecycle Action Panel (With Mandatory Reason & Audit Logging):**
   - **When `PENDING_APPROVAL`:**
     - **`Approve Shop`** (Green/Primary) → Confirmation dialog → executes `rpc.review_shop_application(APPROVED)` → unlocks shop dashboard & public listing.
     - **`Reject Application`** (Red Outline) → Opens modal requiring **mandatory `rejection_reason`** (shown to applicant on `/shop/pending`).
   - **When `APPROVED`:**
     - **`Suspend Shop`** (Danger) → Opens step-up confirmation modal requiring **mandatory `suspension_reason`** → immediately hides shop from Customers & locks Shop Dashboard.
   - **When `REJECTED`:** View reason, allow re-review or manual approval if corrected.
   - **When `SUSPENDED`:**
     - **`Reactivate Shop`** → Confirmation modal with optional note → restores `APPROVED` status.
6. **Approval & Governance History Timeline:** Displays every approval, rejection, suspension, and reactivation event (`timestamp`, `acting Super Admin`, `from -> to status`, `reason`) pulled from `audit_logs` & `shops` review metadata.
