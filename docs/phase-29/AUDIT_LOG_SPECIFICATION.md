# Phase 29 – Administrative Audit Log Specification

## Storage & Immutability

Audit events are persisted in `public.audit_logs` (`REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;` established in `0003_phase13_admin_notifications.sql`), readable strictly by `SUPER_ADMIN`.

## Filtered Viewer (`listAdminAuditLogsFiltered`)

Endpoint: `GET /api/v1/admin/audit-logs?advanced=1`

Supported query filters (`adminAuditLogAdvancedFilterSchema`):
- `actorUserId`: Exact actor UUID match
- `actorRole`: `ALL`, `CUSTOMER`, `SHOP_OWNER`, or `SUPER_ADMIN`
- `action`: Case-insensitive partial match (e.g., `SHOP_APPROVED`, `ADMIN_REPORT_EXPORTED`)
- `entityType`: Target entity table (`shops`, `shop_invitations`, `profiles`, `components`, `enquiries`, `enquiry_follow_ups`, `admin_reports`)
- `fromDate` & `toDate` (`YYYY-MM-DD` UTC bounds)
- `page` & `pageSize` (paginated server-side)

## Secret Redaction

`sanitizeStateForSummary` strips keys matching `/password|token|secret|hash|apiKey|privateKey/i` recursively from `before_state` / `after_state` before generating `changeSummary` and `reason` strings or exporting audit CSVs.
