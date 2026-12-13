# Phase 29 – Super Admin Analytics & Export API Documentation

All endpoints require an active `SUPER_ADMIN` session via `requireSuperAdmin()`. Unauthenticated or unauthorized callers (`SHOP_OWNER`, `CUSTOMER`) receive HTTP `401` / `403`.

## `GET /api/v1/admin/analytics/comprehensive`
- **Query Params** (`adminAnalyticsFilterSchema`):
  - `range`: `ALL | TODAY | LAST_7_DAYS | LAST_30_DAYS | CURRENT_MONTH | PREVIOUS_MONTH | CURRENT_YEAR | CUSTOM`
  - `fromDate`, `toDate`: `YYYY-MM-DD` (required when `range=CUSTOM`)
  - `approval`, `activityState`, `hasEnquiries`, `city`, `q`: Shop performance filters
  - `refresh=1`: Bypasses the 15s aggregate cache cleanly
- **Response**: `AdminComprehensiveAnalyticsDto` (`window`, `overview`, `timeSeries`, `shopPerformance`, `customerAnalytics`, `enquiryAnalytics`, `catalogueStats`, `activityFeed`).

## `GET /api/v1/admin/analytics/export`
- **Query Params** (`adminExportQuerySchema` + `adminAnalyticsFilterSchema`):
  - `type`: `PLATFORM_OVERVIEW | SHOP_PERFORMANCE | CUSTOMER_TRENDS | ENQUIRY_STATISTICS | COMPONENT_CATALOGUE | INVENTORY_SUMMARY | FOLLOW_UP_REPORTS | AUDIT_LOGS`
  - `range`, `fromDate`, `toDate`, shop filters
- **Response**: `text/csv; charset=utf-8` attachment with formula-injection protection and audit logging.

## `GET /api/v1/admin/audit-logs?advanced=1`
- **Query Params** (`adminAuditLogAdvancedFilterSchema`):
  - `actorUserId`, `actorRole`, `action`, `entityType`, `fromDate`, `toDate`, `page`, `pageSize`
- **Response**: `{ items, pagination }` with sensitive keys stripped from change summaries.
