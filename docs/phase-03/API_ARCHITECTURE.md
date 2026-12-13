# Phase 03 – API Architecture & Contract Specification

**Date:** 2026-12-11  
**Base Path:** `/api/v1` (Next.js App Router Route Handlers)  
**Clients Supported:** Web App (`@supabase/ssr` `HttpOnly` cookies) + Future Native Mobile Apps (`Authorization: Bearer <supabase_jwt>`).

---

## 1. API Design Principles

1. **RSC + REST Coexistence:** Next.js Server Components read directly via server-side Supabase + DTO mappers on initial page loads for speed; all interactive mutations, bottom-sheet searches, and client updates call `/api/v1/*` JSON endpoints.
2. **Strict Role Namespacing:** Public/Customer routes (`/api/v1/shops`, `/api/v1/components`, `/api/v1/builds`, `/api/v1/enquiries`), Shop Owner routes (`/api/v1/shop/*`), and Super Admin routes (`/api/v1/admin/*`) are physically separated so authorization guards and output DTO schemas cannot blur across roles.
3. **Zero Price Fields on Customer & Public Endpoints:** Every response under `/api/v1/shops`, `/api/v1/components`, `/api/v1/builds`, and `/api/v1/enquiries` is parsed through strict `.strip()` Zod response schemas containing **zero monetary keys**.

---

## 2. Endpoint Inventory

### A. Public & Customer Endpoints (`/api/v1/*`)

| Method & Endpoint | Auth / Role | Purpose | Key Validation & Output Rules |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/health` | Public | Liveness & DB connectivity check | Returns `{ status: "ok", timestamp }` (no version/secret leaks). |
| `GET /api/v1/shops` | Public / `CUSTOMER` | List approved active shops (`city`, `q`, pagination) | Filters `approval_status = 'APPROVED' AND is_active = true`; returns `ShopPublicDTO[]`. |
| `GET /api/v1/shops/:slug` | Public / `CUSTOMER` | Get single approved shop details | Returns `404` if pending/rejected/suspended. |
| `GET /api/v1/categories` | Public / `CUSTOMER` | List active 18 component categories & slot rules | Ordered by `display_order`. |
| `GET /api/v1/components` | Public / `CUSTOMER` | Search & filter canonical components (optionally scoped to `shopId`) | Rejects/strips price filter/sort params; joins `availability_status` if `shopId` passed; returns `CustomerComponentDTO[]` (**zero prices**). |
| `GET /api/v1/components/:slug` | Public / `CUSTOMER` | Component technical specs detail | Technical specs + shop availability only (**zero prices**). |
| `POST /api/v1/builder/validate` | Public / `CUSTOMER` | Run server-side `COMPAT-01` + `PSU-01` check on draft items | Returns `{ compatible, errors[], warnings[], psu: { fullLoadWatts, recommendedPsuWatts, amps12v, epsPins, requires16Pin, recommendedUpsVa } }`. |
| `GET /api/v1/profile` | `CUSTOMER` (Self) | Fetch customer profile for autofill | Returns `name`, `phone`, `email`, `city`, `state`, `pincode`, `address`. |
| `PATCH /api/v1/profile` | `CUSTOMER` (Self) | Update customer profile | Zod validates Indian E.164/10-digit phone & pincode; cannot mutate `role`. |
| `GET /api/v1/builds` | `CUSTOMER` (Self) | List customer's saved builds | Scoped `WHERE user_id = auth.uid()`; returns `CustomerBuildDTO[]`. |
| `POST /api/v1/builds` | `CUSTOMER` (Self) | Save a new custom PC build | Validates components & shop; recomputes compatibility & PSU summary server-side. |
| `PATCH /api/v1/builds/:id` | `CUSTOMER` (Owner) | Edit/rename saved build | Verifies ownership; never modifies submitted enquiry snapshots. |
| `DELETE /api/v1/builds/:id` | `CUSTOMER` (Owner) | Delete saved build | Verifies ownership. |
| `POST /api/v1/enquiries` | `CUSTOMER` (Self) | Execute 10-step atomic enquiry submission (`ENQ-01`) | Calls `rpc.submit_enquiry`; returns `{ enquiryNo, status, whatsappUrl, whatsappText, itemsSnapshot[] }` (**zero prices**). |
| `GET /api/v1/enquiries` | `CUSTOMER` (Self) | Customer enquiry history | Scoped `WHERE customer_id = auth.uid()`; omits internal shop notes & internal costs. |
| `GET /api/v1/enquiries/:id` | `CUSTOMER` (Owner) | Single enquiry detail + immutable snapshot + `whatsappUrl` | Enforces `customer_id = auth.uid()`; returns customer-safe status & specs only. |
| `POST /api/v1/enquiries/:id/whatsapp-open` | `CUSTOMER` (Owner) | Record customer click on `"Open WhatsApp"` | Updates `whatsapp_opened_at` & increments count (**does NOT mark message delivered**). |

### B. Shop Owner Endpoints (`/api/v1/shop/*`)

| Method & Endpoint | Auth / Role | Purpose | Tenant & Security Enforcement |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/shop/apply` | Auth (`PROSPECTIVE_SHOP` / `USER`) | Submit shop application or redeem invite token | Creates `shops` row with `approval_status = 'PENDING_APPROVAL'` server-side. |
| `GET /api/v1/shop/profile` | `SHOP_OWNER` (Own shop) | View own shop & approval status | Returns `approvalStatus` (`PENDING_APPROVAL` / `APPROVED` / `REJECTED` / `SUSPENDED`). |
| `PATCH /api/v1/shop/profile` | `SHOP_OWNER` + `APPROVED` | Update contact info, hours, E.164 WhatsApp number, logo/banner keys | Cannot modify `approval_status` or `is_verified`. |
| `GET /api/v1/shop/inventory` | `SHOP_OWNER` + `APPROVED` | List master components + own shop's availability (and private costs if `UD-04`) | Scoped strictly to `shop_id = ownShop.id`. |
| `PUT /api/v1/shop/inventory/:componentId` | `SHOP_OWNER` + `APPROVED` | Toggle `is_enabled`, `availability_status`, `lead_time_note` (+ private cost if `UD-04`) | Validates `component_id` exists; RLS enforces `shop_id`. |
| `GET /api/v1/shop/enquiries` | `SHOP_OWNER` + `APPROVED` | Shop enquiry inbox (filter by status, date, `q`) | Scoped strictly `WHERE shop_id = ownShop.id`. |
| `GET /api/v1/shop/enquiries/:id` | `SHOP_OWNER` + `APPROVED` | Full enquiry detail, customer contact, snapshot, internal notes & shop-scoped customer history | Returns `404` if enquiry belongs to another shop. |
| `PATCH /api/v1/shop/enquiries/:id/status` | `SHOP_OWNER` + `APPROVED` | Progress enquiry pipeline status | Writes `enquiry_status_history` row. |
| `POST /api/v1/shop/enquiries/:id/notes` | `SHOP_OWNER` + `APPROVED` | Add internal shop note & `nextFollowUpAt` | Never visible to customers. |
| `GET /api/v1/shop/reports` | `SHOP_OWNER` + `APPROVED` | Shop enquiry funnel, top demanded parts, CSV export | Scoped strictly to `ownShop.id`. |

### C. Super Admin Endpoints (`/api/v1/admin/*`)

| Method & Endpoint | Auth / Role | Purpose | Governance Rules |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/admin/overview` | `SUPER_ADMIN` | Platform KPIs & moderation queue counts | Role-verified + RLS admin policy. |
| `POST /api/v1/admin/shops/invite` | `SUPER_ADMIN` | Send time-limited shop invite link | Hashes invite token (`SHA-256`); writes `audit_logs`. |
| `GET /api/v1/admin/shops` | `SUPER_ADMIN` | List all shops across all approval states | Filter by `approval_status`, `city`, `q`. |
| `POST /api/v1/admin/shops/:id/review` | `SUPER_ADMIN` | Approve, Reject (requires reason), or Suspend/Reactivate shop | Executes `rpc.review_shop_application`; writes `audit_logs`. |
| `GET /api/v1/admin/users` / `PATCH .../status` | `SUPER_ADMIN` | Manage users, roles, and suspensions | Blocks self-demotion / suspending last Super Admin; writes `audit_logs`. |
| `GET`/`POST`/`PATCH` `/api/v1/admin/categories` | `SUPER_ADMIN` | Manage 18 categories & ordering | Soft-disable only to preserve historical builds/snapshots. |
| `GET`/`POST`/`PATCH`/`DELETE` `/api/v1/admin/components` | `SUPER_ADMIN` | Master catalogue CRUD + bulk import | Enforces mandatory category compatibility attributes; soft-archives. |
| `GET /api/v1/admin/enquiries` | `SUPER_ADMIN` | Platform enquiry & SLA monitoring | Read-only monitoring across shops. |
| `GET /api/v1/admin/analytics` | `SUPER_ADMIN` | Platform analytics & CSV reports | Date-range filtered aggregations. |
| `GET /api/v1/admin/audit-logs` | `SUPER_ADMIN` | Immutable audit trail viewer | Read-only (`no DELETE/UPDATE`). |
| `GET`/`PATCH /api/v1/admin/settings` | `SUPER_ADMIN` | Global platform settings (PSU headroom, cooldowns, maintenance) | Writes `audit_logs` before/after values. |
