# Phase 12 – Shop Owner Authentication & Approval Gate

## 1. Shop Owner Onboarding (`/shop/apply`, `POST /api/v1/auth/shop-apply`)

- **UI Component:** `src/components/auth/shop-apply-form.tsx` (`ShopApplyForm`)
- **Invitation & Self-Registration Support:**
  - Accepts optional `?invite=<token>` query parameter verified via SHA-256 hash (`hashInviteToken`) against `shop_invitations` (`status = 'PENDING'`, `invitation_type = 'NEW_SHOP'`, unexpired, matching `target_email`).
  - Invalid or expired tokens fail with `400 INVALID_INVITE_TOKEN`.
- **Server-Side Provisioning (`applyForShopOwner()`):**
  - Uses server-only `service_role` admin client to create the user, assign `profiles.role = 'SHOP_OWNER'`, insert `shops` with `approval_status = 'PENDING_APPROVAL'` and `is_active = false`, add inactive `shop_members` (`OWNER`), mark invitation `ACCEPTED`, and insert an `audit_logs` entry.
  - Never grants `APPROVED` access automatically at registration time.

---

## 2. Shop Owner Sign In & Approval States (`/shop/login`, `/shop/pending`)

- `LoginForm` (`portalRole="SHOP_OWNER"`) validates credentials via `POST /api/v1/auth/login` and rejects non-`SHOP_OWNER` accounts (`403 FORBIDDEN`, clearing cookies cleanly).
- `resolvePostLoginRedirect()` routes:
  - `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`, or missing shop -> `/shop/pending`.
  - `APPROVED` active shop -> `/shop/dashboard` (or validated `/shop/*` `next` path).
- **Approval Gate Screen (`/shop/pending`):**
  - Server Component inspects `shops.approval_status`, `rejection_reason`, and `suspension_reason` and displays a clear status banner plus `LogoutButton`.
  - Operational pages (`/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, `/shop/profile`, `/shop/reports`, `/shop/settings`) enforce both proxy redirect checks and `requirePageAccess(["SHOP_OWNER"], { requireApprovedShop: true })`, keeping unapproved shop owners locked out.
