# Phase 03 – Security & Commercial Privacy Architecture

**Date:** 2026-12-11  
**Threat Model Focus:** Multi-vendor tenant leakage (`Shop A` reading `Shop B`), privilege escalation (`CUSTOMER` calling `/admin` or `/shop`), customer price exposure (`SEC-01`), XSS token theft, and enquiry spam.

---

## 1. Authentication & Session Architecture

- **Provider:** **Supabase Auth** (`@supabase/supabase-js` + `@supabase/ssr`).
- **Cookie-Based Sessions (Fixes NukePC XSS Token Risk):**
  - Server-side middleware and Route Handlers store Supabase access/refresh tokens in **`HttpOnly; Secure; SameSite=Lax`** cookies—never in `localStorage` or JS-accessible storage.
  - Refresh tokens rotate automatically; reuse detection invalidates compromised token families.
- **Auth Methods:** Email + Password (Argon2id/bcrypt managed by Supabase Auth), Google OAuth 2.0, and OTP verification (`UD-06`).
- **Privileged Role Hardening:** Architecture reserves TOTP MFA enforcement capability in Supabase Auth (`aal2`) for `SUPER_ADMIN` (and optionally `SHOP_OWNER`) sessions.

---

## 2. Three-Role Authorization & Row Level Security (RLS) Matrix

Authorization is enforced in **three independent layers** so a bug in one layer does not expose data:
1. **Next.js Edge Middleware:** Redirects unauthenticated or wrong-role navigations away from `/shop/*` and `/admin/*`.
2. **Server Route Handlers / Actions:** Calls `getAuthenticatedContext()` (verified via `supabase.auth.getUser()` — never trusting unverified `getSession()` JWT claims alone) and verifies role + `shop.approval_status === 'APPROVED'`.
3. **PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY` on every public table):**

| Table | `ANON` / `CUSTOMER` Access | `SHOP_OWNER` Access | `SUPER_ADMIN` Access |
| :--- | :--- | :--- | :--- |
| **`profiles`** | Select/Update **own** row only (`id = auth.uid()`); **cannot** update `role` or `status` (column trigger/RLS check). | Select/Update **own** row only. | Full read + status/role governance (via server-verified admin policy). |
| **`shops`** | Select **only** where `approval_status = 'APPROVED' AND is_active = true`. | Select/Update **own** shop (`owner_user_id = auth.uid()`); **cannot** alter `approval_status`. | Full read & approval/suspension updates. |
| **`categories` & `components`** | Select **only** `is_active = true` (zero price columns exist). | Select active components (`is_active = true`). | Full CRUD + soft-archive. |
| **`shop_component_inventory`** | Select `availability_status` & `lead_time_note` for `APPROVED` shops only. | Full CRUD **only** where `shop_id` owned by `auth.uid()` and shop `APPROVED`. | Read all inventory availability. |
| **`shop_private_pricing`** *(if `UD-04` enabled)* | **DENIED (`0` policies / `false`) — ZERO SELECT ACCESS.** | Full CRUD **strictly** where `shop_id` owned by `auth.uid()`. | Optional read or denied per `UD-04` governance. |
| **`saved_builds` & `saved_build_items`** | Full CRUD **only** where `user_id = auth.uid()`. | **DENIED** (shops only see submitted `enquiry_items` snapshots). | Read-only audit if needed. |
| **`enquiries` & `enquiry_items`** | Select **own** (`customer_id = auth.uid()`); Insert via `rpc.submit_enquiry` only. | Select & status update **only** where `shop_id` owned by `auth.uid()`. | Read all (monitoring). |
| **`enquiry_internal_notes`** | **DENIED (`false`) — NEVER READABLE BY CUSTOMERS.** | Full CRUD **only** where `shop_id` owned by `auth.uid()`. | Read-only audit if needed. |
| **`audit_logs`** | **DENIED (`false`)** | **DENIED (`false`)** | `SELECT` only (append-only via `SECURITY DEFINER` RPCs; no `UPDATE`/`DELETE` policies for anyone). |

---

## 3. Enforcing Customer Price Privacy at DB & API Layers (`Task 5` / `SEC-01`)

1. **Physical Table Isolation:**
   - `components`, `saved_builds`, `saved_build_items`, `enquiries`, and `enquiry_items` **have no price, cost, MRP, discount, margin, or quotation columns in PostgreSQL**.
   - Even if a developer writes `SELECT * FROM components` or `SELECT * FROM enquiry_items`, no price exists to leak.
   - Any optional shop-private cost/margin (`UD-04`) lives exclusively in `shop_private_pricing`, protected by RLS (`owner_user_id = auth.uid()`).
2. **Column-Level & DTO Enforcement:**
   - All Customer and Public Route Handlers/RSC loaders pass responses through strict Zod whitelist schemas (`CustomerComponentSchema`, `CustomerBuildSchema`, `CustomerEnquirySchema`) using `.strip()`.
   - Passing `?sort=price_asc`, `?maxPrice=`, or `?budget=` is rejected with `400 VALIDATION_ERROR`.
3. **Automated CI Price-Leakage Tests:**
   - Every CI run executes Vitest + Playwright assertions scanning customer API responses, SSR HTML payloads, and rendered DOM for forbidden keys/tokens (`price`, `costPrice`, `purchasePrice`, `margin`, `quotation`, `totalAmount`, `₹`, `$`).

---

## 4. Rate Limiting, Secret Management, Validation & Audit Logging

- **Rate Limiting:** Sliding-window rate limiting at Edge/API layer (backed by Upstash Redis in production or Postgres token-bucket fallback for MVP):
  - Auth login / password reset: `5` requests / `15 min` per IP+email.
  - Shop registration / enquiries: `cooldown` per `(customer, shop, buildHash)` + daily cap (`UD-05`).
  - Public search/filter endpoints: `120` req/min per IP.
- **Secret Management:**
  - `SUPABASE_SERVICE_ROLE_KEY`, database connection strings, and Sentry/OAuth secrets live strictly in server-only Vercel encrypted environment variables (never prefixed with `NEXT_PUBLIC_`, never committed to Git).
  - Admin operations avoid bypassing RLS unnecessarily: use user-scoped Supabase server client (`@supabase/ssr`) wherever possible, reserving `service_role` strictly for trusted server-only background/admin tasks after explicit `requireSuperAdmin()` verification.
- **HTTP Security Headers (`next.config.ts`):**
  - `X-Frame-Options: DENY`
  - `Content-Security-Policy` (`frame-ancestors 'none'`, strict `script-src` / `img-src` / `connect-src` allowlisting Supabase & Sentry)
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
- **Immutable Audit Logging (`audit_logs`):**
  - Records `actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `diff_summary` (PII/secret scrubbed), `ip_hash`, `created_at`.
  - Append-only: `REVOKE UPDATE, DELETE ON audit_logs FROM PUBLIC, authenticated, anon`.
