# Phase 05 – Protected Route & Middleware Specification

**Date:** 2026-12-11  
**Scope:** Task 7 — Complete public, authentication, Customer, Shop Owner, and Super Admin route map with Next.js Edge Middleware & Server Guard rules.

---

## 1. Canonical Route Map & Access Rules

*(Reconciles Phase 03 Route Groups with Phase 05 Task 7 canonical route names: `/account`, `/my-builds`, `/my-enquiries`, `/shop/*`, `/admin/*`.)*

### 1.1 Public & Auth Routes

| Route Pattern | Allowed Roles | Unauthenticated Behavior | Authenticated Wrong-Role Behavior |
| :--- | :--- | :--- | :--- |
| `/`, `/shops`, `/shops/[slug]` | Public + All | Renders approved active shops (`404` if unapproved/suspended). | Allowed (read-only public view). |
| `/builder`, `/components`, `/components/[slug]` | Public + All | Renders canonical zero-price specs & shop availability *(pending `UD-01` guest toggle)*. | Allowed. |
| `/privacy`, `/terms`, `/disclaimer` | Public + All | Renders full semantic `<main>` legal content. | Allowed. |
| `/login`, `/register`, `/forgot-password` | `ANON` | Renders Customer auth UI. | Redirects authenticated `CUSTOMER` → `/my-builds`, `SHOP_OWNER` → `/shop/dashboard` (or `/shop/pending`), `SUPER_ADMIN` → `/admin/dashboard`. |
| `/shop/apply`, `/shop/login` | `ANON` / Prospective `SHOP_OWNER` | Renders Shop application / invite redemption / login. | Approved `SHOP_OWNER` → `/shop/dashboard`; Pending → `/shop/pending`; `CUSTOMER`/`SUPER_ADMIN` blocked from `/shop/apply` role hijack. |
| `/admin/login` | `ANON` (`SUPER_ADMIN` only) | Renders dedicated Admin login + MFA prompt (`noindex, nofollow`). | Non-admin redirected safely (`/` or `403` without exposing admin internals). |

### 1.2 Customer Protected Routes (`(customer)` Group)

| Route Pattern | Required Role & Status | Unauthenticated Behavior | Wrong-Role Behavior (`SHOP_OWNER` / `SUPER_ADMIN`) |
| :--- | :--- | :--- | :--- |
| `/account`, `/account/addresses`, `/account/settings` *(aliases `/profile` → `/account`)* | `CUSTOMER` (`ACTIVE` or `PENDING_VERIFICATION` for completion) | Redirect to `/login?prevRoute=/account`. | Redirect to own role portal (`/shop/dashboard` or `/admin/dashboard`). |
| `/my-builds`, `/my-builds/[id]` | `CUSTOMER` (`ACTIVE`) | Redirect to `/login?prevRoute=/my-builds` (preserving local draft). | Redirect to own portal; `403` on API. |
| `/my-enquiries`, `/my-enquiries/[id]` *(aliases `/enquiries` → `/my-enquiries`)* | `CUSTOMER` (`ACTIVE`) | Redirect to `/login?prevRoute=/my-enquiries`. | Redirect to own portal; `403` on API. |

### 1.3 Shop Owner Protected Routes (`(shop)` Group)

| Route Pattern | Required Role & Shop Status | Unauthenticated / Unapproved Behavior | Wrong-Role Behavior (`CUSTOMER` / Other Shop) |
| :--- | :--- | :--- | :--- |
| `/shop/pending` | `SHOP_OWNER` (`PENDING_APPROVAL \| REJECTED \| SUSPENDED`) | Unauth → `/shop/login`; `APPROVED` → `/shop/dashboard`. | `CUSTOMER` → `403` / `/`. |
| `/shop/dashboard` | `SHOP_OWNER` + `APPROVED` | Unauth → `/shop/login`; Unapproved → `/shop/pending`. | `CUSTOMER` → `403` / `/`. |
| `/shop/profile` | `SHOP_OWNER` + `APPROVED` | Unauth → `/shop/login`; Unapproved → `/shop/pending`. | `CUSTOMER` → `403`. |
| `/shop/inventory` | `SHOP_OWNER` + `APPROVED` | Unauth → `/shop/login`; Unapproved → `/shop/pending`. | `CUSTOMER` → `403`. |
| `/shop/enquiries`, `/shop/enquiries/[id]` | `SHOP_OWNER` + `APPROVED` | Unauth → `/shop/login`; Unapproved → `/shop/pending`. | `CUSTOMER` → `403`; Other shop's `[id]` → `404`. |
| `/shop/customers`, `/shop/customers/[id]` | `SHOP_OWNER` + `APPROVED` | Shows customers who submitted enquiries **to this shop only**. | `CUSTOMER` → `403`; zero cross-shop records. |
| `/shop/reports` | `SHOP_OWNER` + `APPROVED` | Unauth → `/shop/login`; Unapproved → `/shop/pending`. | `CUSTOMER` → `403`. |
| `/shop/staff` *(P2 multi-staff)* | `SHOP_OWNER` (`OWNER`) + `APPROVED` | Unauth → `/shop/login`; Unapproved → `/shop/pending`. | Non-owner / `CUSTOMER` → `403`. |

### 1.4 Super Admin Protected Routes (`(admin)` Group)

| Route Pattern | Required Role & Assurance | Unauthenticated / Unverified Behavior | Wrong-Role Behavior (`CUSTOMER` / `SHOP_OWNER`) |
| :--- | :--- | :--- | :--- |
| `/admin/dashboard` | `SUPER_ADMIN` (`ACTIVE` + MFA `aal2`) | Redirect to `/admin/login` (or MFA challenge). | Redirect to `/` or return `403` (never render admin shell). |
| `/admin/shops`, `/admin/shops/[id]` | `SUPER_ADMIN` (`ACTIVE` + MFA `aal2`) | Redirect to `/admin/login`. | `403` / redirect. |
| `/admin/users` | `SUPER_ADMIN` (`ACTIVE` + MFA `aal2`) | Redirect to `/admin/login`. | `403` / redirect. |
| `/admin/components`, `/admin/categories` | `SUPER_ADMIN` (`ACTIVE` + MFA `aal2`) | Redirect to `/admin/login`. | `403` / redirect. |
| `/admin/enquiries`, `/admin/analytics`, `/admin/audit-logs`, `/admin/settings` | `SUPER_ADMIN` (`ACTIVE` + MFA `aal2`) | Redirect to `/admin/login`. | `403` / redirect. |

---

## 2. Two-Tier Route Protection Rules

1. **Edge Middleware (`src/middleware.ts`):**
   - Refreshes `@supabase/ssr` cookies on every request (`getUser()`).
   - Blocks suspended/deactivated users (`account_status !== 'ACTIVE'`) from all protected routes.
   - Prevents open redirects on `?prevRoute=` by allowing **only relative internal paths** matching `^\/(?!\/)` (rejecting `https://` or `//evil.com`).
2. **Server Component & API Re-Verification (Mandatory):**
   - Because Next.js Edge Middleware alone must never be the sole security boundary (CVE defense-in-depth), **every protected Server Component (`page.tsx`) and `/api/v1/*` Route Handler** calls `requireRole()` / `requireApprovedShop()` / `requireSuperAdmin()` before reading or returning data, backed by PostgreSQL RLS.
