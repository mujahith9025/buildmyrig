# Phase 05 – Role-Based Permission Matrix & Customer Price Privacy

**Date:** 2026-12-11  
**Scope:** Task 4 (Complete RBAC Matrix), Task 5 (Shop Isolation), and Task 6 (8-Layer Customer Price Privacy Verification).

---

## 1. Comprehensive Resource Permission Matrix

**Legend:** `ALLOW (Own)` = Strictly scoped to `auth.uid()` | `ALLOW (Shop)` = Strictly scoped to `is_approved_shop_member(shop_id)` | `ALLOW (Public)` = Approved/active public data only | `ALLOW (All)` = Platform-wide | `DENY` = Blocked at Middleware, API (`403`/`404`), and PostgreSQL RLS.

| Resource / Action | `ANON` | `CUSTOMER` | `SHOP_OWNER` (Pending / Suspended) | `SHOP_OWNER` (Approved) | `SUPER_ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Own Profile & Addresses (`/account`)** | `DENY` | `ALLOW (Own)` | `ALLOW (Own)` | `ALLOW (Own)` | `ALLOW (Own)` |
| **Other Users' Profiles & Account Status** | `DENY` | `DENY` | `DENY` | `DENY` | `ALLOW (All)` |
| **Assign/Modify User Roles** | `DENY` | `DENY` | `DENY` | `DENY` | `ALLOW (All + Audit)` |
| **Public Approved Shop Info (`/shops`)** | `ALLOW (Public)` | `ALLOW (Public)` | `ALLOW (Public)` | `ALLOW (Public)` | `ALLOW (All)` |
| **Unapproved / Rejected / Suspended Shops** | `DENY` | `DENY` | `ALLOW (Own Pending View)` | `ALLOW (Own)` | `ALLOW (All)` |
| **Approve / Reject / Suspend Shops** | `DENY` | `DENY` | `DENY` | `DENY` | `ALLOW (All + Audit)` |
| **Own Shop Profile & WhatsApp Config** | `DENY` | `DENY` | `DENY (Suspended)` | `ALLOW (Shop)` | `ALLOW (All)` |
| **Competing Shop Profile / Private Data** | `DENY` | `DENY` | `DENY` | **`DENY`** | `ALLOW (All)` |
| **Public Master Component Technical Specs** | `ALLOW (Public)` | `ALLOW (Public)` | `ALLOW (Public)` | `ALLOW (Public)` | `ALLOW (All)` |
| **Create / Edit / Archive Master Catalogue & Categories** | `DENY` | `DENY` | `DENY` | `DENY` *(P2 request only if `UD-02`)* | `ALLOW (All + Audit)` |
| **Shop Inventory Availability (`shop_components`)** | `ALLOW (Read Public)` | `ALLOW (Read Public)` | `DENY` | `ALLOW (Shop CRUD)` | `ALLOW (Read / Moderate)` |
| **Competing Shop Inventory Admin** | `DENY` | `DENY` | `DENY` | **`DENY`** | `ALLOW (Read)` |
| **Private Commercial Costs / Margins (`shop_component_commercials`)** | **`DENY`** | **`DENY`** | `DENY` | `ALLOW (Shop)` *(if `UD-04`)* | `DENY` *(or audit-only per `UD-04`)* |
| **Saved PC Builds (`pc_builds`, `pc_build_items`)** | `DENY` *(Local draft only)* | `ALLOW (Own)` | `DENY` | `DENY` | `ALLOW (Read Analytics)` |
| **Other Customers' Saved Builds** | `DENY` | **`DENY`** | `DENY` | `DENY` | `ALLOW (Support Audit)` |
| **Submit Enquiry (`ENQ-01`)** | `DENY` | `ALLOW (Own)` | `DENY` | `DENY` | `DENY` |
| **Customer Enquiry History (`v_customer_enquiries`)** | `DENY` | `ALLOW (Own)` | `DENY` | `DENY` | `ALLOW (All)` |
| **Shop Enquiry Inbox, Snapshots & Authorized Customer Records** | `DENY` | `DENY` | `DENY` | `ALLOW (Shop)` | `ALLOW (All)` |
| **Competing Shop Enquiries & Customer Records** | `DENY` | `DENY` | `DENY` | **`DENY`** | `ALLOW (All)` |
| **Internal Shop Notes & Private Offline Quote Refs (`enquiry_internal_notes`)** | **`DENY`** | **`DENY`** | `DENY` | `ALLOW (Shop)` | `ALLOW (Read Audit)` |
| **Shop Reports & Staff Invites (`shop_members`)** | `DENY` | `DENY` | `DENY` | `ALLOW (Shop Owner)` | `ALLOW (Read)` |
| **Platform Analytics, Platform Settings & `audit_logs`** | `DENY` | `DENY` | `DENY` | `DENY` | `ALLOW (All)` |

---

## 2. Explicit Summary of Denied Permissions (Defense-in-Depth)

- **Customers (`CUSTOMER`) are explicitly denied:**
  - Any access to `/shop/*` or `/admin/*` pages and APIs.
  - Any read/write access to other customers' `profiles`, `customer_addresses`, `pc_builds`, or `enquiries`.
  - Any access to `shop_component_commercials`, `enquiry_internal_notes`, `shop_members`, `shop_invitations`, `audit_logs`, or `platform_settings` (non-public keys).
  - Any mutation of `role`, `account_status`, `components`, `shops`, or `shop_components`.
- **Shop Owners (`SHOP_OWNER`) are explicitly denied:**
  - Dashboard operational access while `approval_status` is `PENDING_APPROVAL`, `REJECTED`, or `SUSPENDED`.
  - Any read/write access to **any other shop's** profile, inventory, commercials, enquiries, customer history, internal notes, or reports.
  - Viewing a customer's enquiries submitted to competing shops.
  - Self-approving their own shop, modifying `components` master specs directly, viewing `audit_logs`, or altering platform settings.

---

## 3. Customer Price Privacy Checklist (`Task 6` — 8 Verification Surfaces)

| Verification Surface | Enforcement Control |
| :--- | :--- |
| **1. Database Queries** | Customer/public queries select from `components`, `shop_components`, `v_customer_shop_components`, and `v_customer_enquiries` (which physically lack monetary columns) — never joining `shop_component_commercials` or `enquiry_internal_notes`. |
| **2. API Responses** | Every Customer/Public endpoint parses payloads through strict Zod `.strip()` DTOs (`CustomerComponentDTO`, `CustomerBuildDTO`, `CustomerEnquiryDTO`) containing zero monetary fields. |
| **3. Direct Object Access (IDOR)** | Direct `GET /api/v1/shop/inventory/:id`, `/api/v1/shop/enquiries/:id`, or REST calls to `shop_component_commercials` fail with `403`/`404` for `CUSTOMER` tokens at both API guard and RLS. |
| **4. Saved Build Endpoints** | `POST/GET/PATCH /api/v1/builds` stores and returns component IDs, quantities, technical spec snapshots, compatibility, and PSU wattage only. |
| **5. Search Endpoints** | `GET /api/v1/components` excludes price indexing and rejects `?minPrice=`, `?maxPrice=`, `?budget=`, `?sort=price_asc|price_desc` (`400`). |
| **6. Enquiry & WhatsApp Details** | `enquiries`, `enquiry_items`, `v_customer_enquiries`, and generated `wa.me` URLs contain zero prices, quotations, or totals; `QUOTED_OFFLINE` maps to `IN_PROGRESS` for customers. |
| **7. Client-Side State & RSC Payloads** | Next.js Server Components pass only `Customer*DTO` props to client components; `Zustand` draft state holds only `componentId`, `categorySlug`, `quantity`, and compatibility/wattage state. |
| **8. Error Responses & Logs** | Standardized error envelopes (`{ error: { code, message, requestId } }`) and Sentry telemetry scrubbers strip any internal cost/margin context before logging or returning to clients. |
