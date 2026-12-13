# Phase 03 – Backend Architecture

**Date:** 2026-12-11  
**Model:** Modular TypeScript Server Tier (Next.js App Router Route Handlers & Server Actions) + PostgreSQL ACID RPCs (`Supabase`)  
**Core Rule:** **Never trust client-side authorization, compatibility flags, shop availability flags, or price omissions.**

---

## 1. Server-Side Request Pipeline

Every state-changing or protected backend operation executes the following deterministic pipeline:

```mermaid
flowchart LR
    Req["Incoming Request (/api/v1/* or Server Action)"] --> RL["1. Rate Limiter (Auth/OTP/Enquiry)"]
    RL --> Auth["2. Verify Supabase JWT Cookie / Bearer Token"]
    Auth --> RBAC["3. Server RBAC & Shop Approval Guard"]
    RBAC --> Zod["4. Zod Request Schema Validation"]
    Zod --> Domain["5. Domain Service (Compatibility / PSU / Enquiry / Inventory)"]
    Domain --> DB["6. Supabase Postgres Query / PL/pgSQL ACID RPC (RLS Enforced)"]
    DB --> DTO["7. Strict Whitelist Output DTO Mapper (Zero Price Leakage)"]
    DTO --> Res["JSON Response / Error Envelope"]
```

---

## 2. Core Server-Side Domain Services (`src/lib/domain/`)

| Service Module | Responsibilities | Server-Side Invariants Enforced |
| :--- | :--- | :--- |
| **`authGuard.ts`** | Resolves `auth.getUser()` + `profiles` + `shops` from DB on the server. | Never trusts `role` or `shopId` from client headers/body/cookies; verifies `shop.approvalStatus === 'APPROVED'` for shop operations. |
| **`compatibilityService.ts`** | Shared deterministic validator (`10` blocking + `5` advisory rules from Phase 02 `COMPAT-01`). | Re-executes on **every** `POST /saved-builds` and `POST /enquiries` using authoritative DB component specs (ignoring client-computed compatibility booleans). |
| **`psuService.ts`** | Deterministic wattage & electrical calculator (`PSU-01`: `fullLoadWatts`, `+25%/+40%` headroom, `recommendedPsuWatts`, `12V A`, EPS/16-pin, UPS VA). | Computes authoritative wattage snapshot on save and enquiry submit. |
| **`catalogueService.ts`** | Reads 18 categories + master components; joins `shop_component_inventory` availability when `shopId` is provided. | Customer projections **explicitly select** technical columns only; never queries `shop_private_pricing`. |
| **`shopInventoryService.ts`** | Manages shop availability (`IN_STOCK`, `ON_ORDER`, `OUT_OF_STOCK`, `leadTimeNote`) and private vendor costs (if `UD-04` enabled). | Scopes all mutations to `WHERE shop_id = verifiedOwnerShop.id`. |
| **`enquiryService.ts`** | Executes 10-step enquiry pipeline (`ENQ-01`), builds sanitized `wa.me` URL, logs `whatsappOpenedAt`, enforces status transitions (`SHOP-09`). | Calls atomic Postgres RPC `submit_enquiry(...)` so build save + enquiry creation + immutable `enquiry_items` snapshot + audit entry succeed or fail together. |
| **`adminService.ts`** | Handles shop invitations, approvals, rejections, suspensions, user status changes, master catalogue CRUD, and analytics aggregations. | Writes immutable rows to `audit_logs` inside the same transaction for every governance action. |

---

## 3. Database Transaction Strategy (ACID over Supabase)

Because standard PostgREST HTTP calls execute single statements, BuildMyRig uses **PostgreSQL `PL/pgSQL` RPC functions** (`SECURITY INVOKER` or tightly guarded `SECURITY DEFINER` checking `auth.uid()`) for multi-table atomic mutations:

1. **`rpc.submit_enquiry(...)` Transaction:**
   - **Step A:** Lock/verify `profiles.status === 'ACTIVE'` and `shops.approval_status === 'APPROVED'` & `is_active === true`.
   - **Step B:** Verify cooldown (`enquiries` count/timestamp check per `UD-05`).
   - **Step C:** Verify every `component_id` in the payload exists, `is_active === true`, and `shop_component_inventory` for `shop_id` is `is_enabled === true` and `availability_status !== 'OUT_OF_STOCK'`.
   - **Step D:** Upsert `saved_builds` + `saved_build_items` (if build ID passed or creating new build).
   - **Step E:** Generate unique `enquiry_no` (`BMR-ENQ-YYYYMMDD-XXXXXX` via Postgres sequence/formatter).
   - **Step F:** Insert `enquiries` (`status = 'NEW'`, `customer_contact_snapshot`, `compatibility_summary`, `psu_summary`) + bulk insert immutable `enquiry_items` (`brand`, `model`, `sku`, `category_slug`, `quantity`, `specs_snapshot_jsonb`, `availability_at_submit`).
   - **Step G:** Insert initial `enquiry_status_history` (`NULL -> 'NEW'`) and `audit_logs` record.
   - **Result:** All steps commit atomically or roll back completely with zero partial/corrupted enquiries.
2. **`rpc.review_shop_application(...)` Transaction:**
   - Atomically updates `shops.approval_status`, `reviewed_by`, `reviewed_at`, `rejection_reason` and inserts an immutable `audit_logs` entry.

---

## 4. Standardized Error Handling & Validation

- **Input Validation:** Every Route Handler & Server Action parses body/query params with **Zod** (`safeParse`) before touching the database. Unknown/forbidden query params like `?maxPrice=` or `?sort=price_asc` are rejected (`400`) or stripped.
- **Canonical Error Envelope:**
  ```json
  {
    "error": {
      "code": "COMPATIBILITY_BLOCKED",
      "message": "Selected motherboard socket (LGA1700) does not match CPU socket (AM5).",
      "details": [{ "rule": "CPU_MOBO_SOCKET", "slots": ["cpu", "motherboard"] }],
      "requestId": "req_01J..."
    }
  }
  ```
- **Error Code Taxonomy:**
  - `400 VALIDATION_ERROR` (Zod schema failures)
  - `401 UNAUTHENTICATED` (missing/expired session)
  - `403 FORBIDDEN` / `SHOP_NOT_APPROVED` / `ROLE_MISMATCH`
  - `404 NOT_FOUND` (including hidden/suspended shops or cross-tenant IDs to prevent ID enumeration)
  - `409 CONFLICT` / `SHOP_UNAVAILABLE` / `PART_OUT_OF_STOCK`
  - `422 COMPATIBILITY_BLOCKED`
  - `429 RATE_LIMITED` (includes `retryAfterSeconds`)
  - `500 INTERNAL_ERROR` (sanitized generic message; full error + `requestId` shipped to Sentry/server logs without secrets or PII)
