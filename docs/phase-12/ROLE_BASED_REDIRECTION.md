# Phase 12 – Role-Based Redirection

## 1. Server-Derived Redirection Rules (`src/lib/auth/redirects.ts`)

Role routing is resolved strictly server-side using the authenticated user's `profiles.role` and `shops.approval_status` — client-provided roles or unsafe external redirect parameters are never trusted.

| Verified Role | Shop Approval Status | Default Landing (`getRoleLandingPath`) | Requested `next` Policy (`resolvePostLoginRedirect`) |
| --- | --- | --- | --- |
| `CUSTOMER` | `null` | `/my-builds` | Allowed for internal non-shop/non-admin paths (e.g., `/builder`, `/account`); `/shop/*` and `/admin/*` stripped to `/my-builds` |
| `SHOP_OWNER` | `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`, or `null` | `/shop/pending` | **Always** forced to `/shop/pending` regardless of `next` |
| `SHOP_OWNER` | `APPROVED` | `/shop/dashboard` | Allowed for `/shop/*` paths (excluding `/shop/login`, `/shop/apply`); otherwise `/shop/dashboard` |
| `SUPER_ADMIN` | `null` | `/admin/dashboard` | Allowed for `/admin/*` paths (excluding `/admin/login`); otherwise `/admin/dashboard` |

---

## 2. Open-Redirect & Cross-Portal Protections

- `sanitizeRedirectPath()` permits only relative paths starting with a single `/` and rejects protocol-relative (`//evil.com`), backslash (`\`), or external scheme URLs.
- Authenticated users navigating to auth portals (`/login`, `/register`, `/shop/login`, `/admin/login`) via `updateSession()` are redirected cleanly to their authoritative landing page (`getRoleLandingPath`).
