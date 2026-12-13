# Phase 12 – Protected Routes & Defense-in-Depth

Protected routes enforce **two-tier authorization**: Edge/Proxy verification (`src/proxy.ts` -> `updateSession()`) plus Server Component / API handler re-verification (`requirePageAccess()`, `getAuthenticatedContext()`, `requireRole()`, `requireApprovedShop()`).

---

## 1. Route Protection Matrix

| Route Prefix / Path | Access Boundary | Unauthenticated Result | Unauthorized Role / Unapproved Result |
| --- | --- | --- | --- |
| `/`, `/shops`, `/builder`, `/components`, `/privacy`, `/terms`, `/disclaimer` | Public + All Roles | `200` Render (`Builder` passes `null` autofill safely) | Allowed |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/shop/apply`, `/shop/login`, `/admin/login` | Auth Portals | `200` Render (`admin/login` sets `noindex, nofollow`) | Authenticated non-recovery visits redirect to authoritative role dashboard |
| `/account`, `/account/settings` | Authenticated Active Users | `307` Redirect -> `/login?next=...` | Suspended accounts redirected to `/login?error=account_suspended` |
| `/my-builds`, `/my-enquiries` | `CUSTOMER` (`ACTIVE`) | `307` Redirect -> `/login?next=...` | `SHOP_OWNER` / `SUPER_ADMIN` redirected to own role portal |
| `/shop/pending` | `SHOP_OWNER` (Unapproved) | `307` Redirect -> `/shop/login?next=/shop/pending` | Non-owner redirected out; `APPROVED` redirected to `/shop/dashboard` |
| `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, `/shop/profile`, `/shop/reports`, `/shop/settings` | `SHOP_OWNER` + `APPROVED` | `307` Redirect -> `/shop/login?next=...` | Unapproved `SHOP_OWNER` -> `/shop/pending`; other roles redirected out |
| `/admin/*` (excluding `/admin/login`) | `SUPER_ADMIN` (`ACTIVE`) | `307` Redirect -> `/admin/login?next=...` | Non-admin redirected safely away; Server Layout never renders admin shell |
| `/api/v1/profile/*`, `/api/v1/auth/change-password` | Authenticated Server API | `401 UNAUTHENTICATED` (or `503` unconfigured) | `403 FORBIDDEN` on invalid privileges |
