# Phase 14 – Shop Membership & Granular Permissions

## 1. Role Hierarchy (`ShopMemberRole`)

Three distinct shop membership levels live in `public.shop_members` and are evaluated server-side by `getAuthenticatedContext()` (`src/lib/auth/guards.ts`), `assertShopPermission()` (`src/lib/auth/permissions.ts`), and PostgreSQL `has_shop_member_role()`.

| Permission | `OWNER` | `MANAGER` | `STAFF` |
| --- | :---: | :---: | :---: |
| `SHOP_DASHBOARD_VIEW` | Allowed | Allowed | Allowed |
| `SHOP_PROFILE_EDIT` | Allowed | Allowed | **Denied (`403`)** |
| `SHOP_STORAGE_UPLOAD` | Allowed | Allowed | **Denied (`403`)** |
| `SHOP_INVENTORY_MANAGE` *(Phase 15+)* | Allowed | Allowed | Allowed |
| `SHOP_ENQUIRY_MANAGE` *(Phase 16–17)* | Allowed | Allowed | Allowed |
| `SHOP_STATUS_TOGGLE` (`is_active`) | **Allowed** | **Denied (`403`)** | **Denied (`403`)** |
| `SHOP_MEMBERS_MANAGE` (`POST`/`PATCH`/`DELETE`) | **Allowed** | **Denied (`403`)** | **Denied (`403`)** |
| `SHOP_SETTINGS_MANAGE` | **Allowed** | **Denied (`403`)** | **Denied (`403`)** |

---

## 2. Security Safeguards

- `SHOP_MEMBERS_MANAGE` endpoints (`/api/v1/shop/members`, `/api/v1/shop/members/[id]`) prevent downgrading or deactivating the primary owner (`shops.owner_user_id`) and reject assigning `SUPER_ADMIN` accounts as staff members.
- Updating or removing a member UUID belonging to another shop yields `404 NOT_FOUND` (never `403` leaking UUID existence).
- Inactive (`is_active = false`) staff rows are ignored by `getAuthenticatedContext()` and `has_shop_member_role()`.
