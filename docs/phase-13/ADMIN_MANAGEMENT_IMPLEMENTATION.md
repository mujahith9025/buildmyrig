# Phase 13 – Super Admin Management Implementation

## 1. Admin Dashboard Overview (`/admin/dashboard`)

- **Server Entry:** `src/app/(admin)/admin/dashboard/page.tsx` -> enforces `requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" })` and loads live aggregations via `getAdminDashboardOverview()` (`src/services/admin.service.ts`).
- **UI Client:** `src/components/admin/admin-overview-client.tsx` (`AdminOverviewClient`).
- **Real Database Aggregations (`0` Invented Metrics):**
  - `totalCustomers` (`profiles` where `role = 'CUSTOMER'`)
  - `totalShops`, `approvedShops`, `pendingShops`, `rejectedShops`, `suspendedShops` (`shops` where `deleted_at IS NULL`)
  - `pendingInvitations` (`shop_invitations` where `status = 'PENDING'`)
  - `optionalModules.components` & `optionalModules.enquiries`: probes optional future-phase tables (`components`, `enquiries`) and displays real counts when tables exist, or an explicit `"module pending"` notice when absent.
- **Activity Panels:** Displays `recentNotifications` (unread mark support via `PATCH /api/v1/admin/notifications`) and `recentAuditLogs`.

---

## 2. Admin Navigation & Security Boundaries

- Dedicated routes protected by `src/proxy.ts` (`updateSession`) AND `src/app/(admin)/layout.tsx` (`requirePageAccess(["SUPER_ADMIN"])`, `robots: { index: false, follow: false }`).
- All `/api/v1/admin/*` endpoints execute `requireSuperAdmin()` and enforce `assertSameOrigin()` on mutations.
