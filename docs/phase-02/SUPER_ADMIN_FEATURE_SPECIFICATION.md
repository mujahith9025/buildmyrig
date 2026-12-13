# Phase 02 – Super Admin Feature Specification

**Audit Date:** 2026-12-11  
**Target Role:** `SUPER_ADMIN`  
**Scope:** Platform governance, multi-vendor onboarding, master component catalogue, enquiry oversight, RBAC, analytics, audit logs, and global configuration (`/admin/*`).

---

## 1. Dashboard & Shop Governance

### `ADM-01`: Super Admin Overview Dashboard
- **Description:** Real-time operational command center for platform health and pending moderation queues.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Displays live KPIs (Total Approved Shops, Pending Shop Approvals, Total Customers, Saved Builds, Enquiries Today/7d/30d, Pending Component Requests), recent critical audit events, and quick links to approval queues.
- **Data Requirements:** Aggregated read queries across `shops`, `users`, `saved_builds`, `enquiries`, `component_requests`, `audit_logs`.
- **Dependencies:** `ADM-03`, `ADM-09`, `ADM-10`.
- **Acceptance Criteria:**
  - Only `SUPER_ADMIN` role can access `/admin/*` UI routes and `/api/admin/*` endpoints (`403` for `CUSTOMER` and `SHOP_OWNER`).
- **Priority:** **P0**

### `ADM-02`: Shop Owner Invitation Management
- **Description:** Allows Super Admins to generate time-limited onboarding invitations for trusted computer shops.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Admin enters shop contact email/name and sends an encrypted single-use invite token (`expiresAt` e.g. 7 days), tracks `SENT` / `ACCEPTED` / `EXPIRED` / `REVOKED` state, and can revoke unused invites.
- **Data Requirements:** `shop_invitations` (`id`, `email`, `shopName`, `tokenHash`, `invitedByAdminId`, `status`, `expiresAt`, `acceptedAt`).
- **Dependencies:** Email notification service, `SHOP-01`.
- **Acceptance Criteria:**
  - Expired or revoked tokens fail gracefully during `SHOP-01` registration.
  - Every invite creation/revocation writes an immutable entry to `audit_logs`.
- **Priority:** **P1** *(Priority elevates to P0 if `UD-03` selects invite-only onboarding)*

### `ADM-03`: Shop Approval & Rejection Workflow
- **Description:** Gatekeeper workflow reviewing pending shop owner applications before allowing platform visibility.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Queue of `PENDING_APPROVAL` shops showing owner identity, business info, city/service areas, WhatsApp number, and uploaded verification documents. Admin can **Approve** (activates shop and notifies owner) or **Reject** (requires written `rejectionReason`, notifies owner).
- **Data Requirements:** `shops` (`approvalStatus`, `reviewedByAdminId`, `reviewedAt`, `rejectionReason`), `audit_logs`.
- **Dependencies:** `SHOP-01`.
- **Acceptance Criteria:**
  - Approved shops immediately become visible in `CUST-04` and unlock `SHOP-03`/`SHOP-04`/`SHOP-07`.
  - Rejected action mandates a non-empty reason and logs actor/timestamp in `audit_logs`.
- **Priority:** **P0**

### `ADM-04`: Shop Suspension & Reactivation
- **Description:** Allows Super Admins to immediately suspend non-compliant shops or reactivate resolved shops.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Admin clicks **Suspend Shop** with mandatory reason; system immediately removes the shop from customer discovery (`CUST-04`), blocks new build/enquiry submissions to that shop (`CUST-05`, `ENQ-01`), revokes or restricts shop write permissions, and logs the event. **Reactivate** restores `APPROVED` state.
- **Data Requirements:** `shops.approvalStatus = 'SUSPENDED'`, `suspendedAt`, `suspensionReason`, `audit_logs`.
- **Dependencies:** `ADM-03`.
- **Acceptance Criteria:**
  - Within 1 request cycle of suspension, customers attempting to open `/shops/[slug]` or submit an enquiry to that shop receive a clear `"Shop currently unavailable"` response.
- **Priority:** **P0**

---

## 2. User & Permission Management

### `ADM-05`: User Management (Customers, Shop Owners, Admins)
- **Description:** Central user directory to search, inspect, verify, or disable accounts across all 3 roles.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Filter users by role (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`), verification state, or status (`ACTIVE`, `SUSPENDED`); view user profile summary and active sessions; suspend/reactivate abusive accounts or force session revocation.
- **Data Requirements:** `users` (`id`, `email`, `role`, `status`, `emailVerifiedAt`, `phoneVerifiedAt`, `lastLoginAt`), `sessions`.
- **Dependencies:** `CUST-01`, `SHOP-01`.
- **Acceptance Criteria:**
  - Suspending a user immediately invalidates active refresh sessions.
  - Admin cannot accidentally demote or suspend the last remaining active `SUPER_ADMIN`.
- **Priority:** **P0**

### `ADM-11`: Role & Permission Management (RBAC Matrix)
- **Description:** Fine-grained RBAC governance for Super Admin / Sub-Admin / Moderator / Support capabilities.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** View predefined roles (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`, plus optional staff sub-roles like `CATALOG_MANAGER` / `COMPLIANCE_ADMIN` if needed), inspect permission grants (`catalogue:write`, `shops:approve`, `enquiries:read_all`, `audit:read`, `settings:write`), and assign staff roles securely with dual audit logging.
- **Data Requirements:** `roles`, `permissions`, `role_permissions`, `audit_logs`.
- **Dependencies:** `ADM-05`.
- **Acceptance Criteria:**
  - Permission checks are enforced server-side on every admin API route; privilege changes require re-authentication or elevated session verification.
- **Priority:** **P1**

---

## 3. Master Component Catalogue & Category Governance

### `ADM-06`: Component Category Management (18 Categories)
- **Description:** Manages the 18 canonical PC & peripheral categories, ordering, icons, and slot rules.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** View and configure the 18 categories (`Processor` through `Accessories`), set display order in the builder, mark categories as `core_required` vs `optional` vs `multi_quantity_allowed`, and manage active status without breaking historical snapshots.
- **Data Requirements:** `categories` (`id`, `slug`, `name`, `displayOrder`, `isRequiredInBuild`, `allowMultiple`, `maxQuantity`, `isActive`).
- **Dependencies:** Component schema (`Phase 02 Component Catalogue`).
- **Acceptance Criteria:**
  - Core 18 categories seeded cleanly; disabling a category hides it from new builds while preserving existing saved builds and enquiry snapshots.
- **Priority:** **P0**

### `ADM-07`: Master Component Catalogue Management (Zero Public Pricing)
- **Description:** Authoritative CRUD workspace for all canonical hardware and accessory SKUs across the 18 categories.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Create, edit, archive, and bulk-import (CSV/JSON) master components with category-specific compatibility attributes (sockets, DDR gen, dimensions, wattage, connectors, clearances) and media assets. **Master catalogue holds NO retail/purchase prices.**
- **Data Requirements:** `components` + category-specific attribute tables/JSONB validated by strict Zod schemas per category.
- **Dependencies:** `ADM-06`.
- **Acceptance Criteria:**
  - Cannot publish (`isActive = true`) a CPU, Motherboard, RAM, GPU, PSU, or Cabinet without mandatory compatibility/wattage fields populated.
  - Archiving (`soft-delete`) hides a component from new selections without breaking existing saved builds or historical enquiry snapshots.
- **Priority:** **P0**

### `ADM-08`: Component Approval Queue *(Pending Decision `UD-02`)*
- **Description:** Reviews and approves/rejects new component submissions proposed by Shop Owners.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Inspect proposed SKU specs against existing master records (deduplicating by brand + model/SKU), edit/normalize technical attributes, and **Approve & Publish** into master catalogue or **Reject** with reason.
- **Data Requirements:** `component_requests` (`status`: `PENDING | APPROVED | REJECTED`, `normalizedComponentId`).
- **Dependencies:** `SHOP-06`, `ADM-07`.
- **Acceptance Criteria:**
  - Deduplication check prevents duplicate canonical components with slightly different spellings.
- **Priority:** **P2** *(Subject to Unresolved Decision `UD-02`)*

---

## 4. Monitoring, Analytics, Audit Logs & Settings

### `ADM-09`: Platform-Wide Enquiry Monitoring
- **Description:** Read-only (and moderation-capable) oversight of all customer enquiries across all shops.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Filter enquiries by shop, customer, status, city, or date; inspect full build snapshot, compatibility validation record, WhatsApp Click-to-Chat trigger timestamp, and shop responsiveness (time from `createdAt` to first `VIEWED`/`CONTACTED` status update). Respects shop privacy if internal shop purchase costs are isolated or flagged for compliance only.
- **Data Requirements:** `enquiries`, `enquiry_items`, `enquiry_status_history`, `shops`.
- **Dependencies:** `ENQ-01`, `SHOP-07`.
- **Acceptance Criteria:**
  - Admin can identify stale/unanswered `NEW` enquiries (`> 24h` without shop review) for SLA follow-up.
- **Priority:** **P1**

### `ADM-10`: Platform Analytics & Exportable Reports
- **Description:** Executive analytics covering marketplace growth, shop performance, and hardware demand.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:** Visualizations & downloadable CSV reports covering:
  - Approved vs. pending vs. suspended shops by city/state.
  - Customer signups, active builders, saved builds, and enquiry conversion funnel.
  - Enquiries volume & response-time SLA by shop.
  - Top demanded CPUs, GPUs, Motherboards, Cabinets, and PSU wattage tiers across the platform.
- **Data Requirements:** Date-indexed SQL aggregations (`enquiries`, `saved_builds`, `enquiry_items`, `shops`, `users`).
- **Dependencies:** `ADM-01`, `ADM-09`.
- **Acceptance Criteria:**
  - Reports support date-range filtering (`7d`, `30d`, `90d`, custom) and export cleanly to CSV without exposing customer passwords or forbidden commercial leakage.
- **Priority:** **P1**

### `ADM-12`: Immutable Audit Logs & Platform Configuration
- **Description:** Tamper-evident audit trail of sensitive actions plus global platform settings management.
- **User Role:** `SUPER_ADMIN`.
- **Expected Behavior:**
  - **Audit Logs:** Immutable append-only log capturing actor ID, role, action (`SHOP_APPROVED`, `SHOP_SUSPENDED`, `USER_ROLE_CHANGED`, `COMPONENT_PUBLISHED`, `SETTINGS_UPDATED`, `LOGIN_FAILED_LOCKOUT`), target entity/ID, before/after summary (never secrets/passwords), IP/User-Agent, and timestamp.
  - **Platform Settings:** Configure PSU headroom defaults (`25%` / `40%`), enquiry rate limits/cooldowns, default WhatsApp message template structure, maintenance mode toggle, and legal page versions (`/terms`, `/privacy`).
- **Data Requirements:** `audit_logs` (append-only, no UPDATE/DELETE permissions), `platform_settings` (key-value typed config).
- **Dependencies:** All Admin & Shop state-changing actions.
- **Acceptance Criteria:**
  - Every Admin approval, suspension, role edit, and catalogue schema change generates an audit log row.
  - Audit logs cannot be edited or deleted via UI or API.
- **Priority:** **P0** (Audit Logs) / **P1** (Dynamic Settings UI)
