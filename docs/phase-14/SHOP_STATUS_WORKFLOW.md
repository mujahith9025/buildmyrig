# Phase 14 – Shop Status Workflow (`approval_status` vs `is_active`)

## 1. Separated Status Dimensions

BuildMyRig intentionally separates **platform governance approval** (controlled solely by `SUPER_ADMIN`) from **storefront visibility** (controlled by an approved shop `OWNER`).

| Dimension | Values | Controlled By | Operational Effect |
| --- | --- | --- | --- |
| **`approval_status`** | `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `SUSPENDED` | `SUPER_ADMIN` only (`/api/v1/admin/shops/[id]/review`) | Must equal `APPROVED` before Shop Owner/Members can access `/shop/dashboard`, `/shop/profile`, `/shop/settings`, or public `/shops` |
| **`is_active`** | `true` (**Active**) / `false` (**Inactive**) | `OWNER` only (`PATCH /api/v1/shop/status`) when `approval_status === 'APPROVED'` | When `false`, hides the shop from public `/shops` and `/shops/[slug]` (`404`) while letting the Owner retain dashboard access (`Storefront Paused` alert) |

---

## 2. Allowed State Transitions

- `PENDING_APPROVAL` -> `APPROVED` (Admin approves -> sets `is_active = true`) or `REJECTED` (Admin rejects -> `is_active = false`).
- `APPROVED` (`is_active = true`) <-> `APPROVED` (`is_active = false`) toggled cleanly by shop `OWNER` via `toggleShopOperationalStatus()`.
- `APPROVED` -> `SUSPENDED` (Admin suspends -> sets `is_active = false`, blocks all shop operations immediately).
- `SUSPENDED` -> `APPROVED` (Admin reactivates -> restores operational access).
