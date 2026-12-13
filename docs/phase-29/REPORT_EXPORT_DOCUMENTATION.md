# Phase 29 – Report Export Documentation

## Endpoint: `GET /api/v1/admin/analytics/export`

- **Authorization**: Strict `requireSuperAdmin()` + rate limiting (`30 / 60s` per admin user). Non-admin roles receive HTTP `403 FORBIDDEN`.
- **Supported Report Types (`ADMIN_EXPORT_TYPES`)**:
  1. `PLATFORM_OVERVIEW` — Platform, shop, catalogue, build, enquiry, and operational metrics.
  2. `SHOP_PERFORMANCE` — Per-shop enquiry volume, conversion %, follow-up completion %, and last activity.
  3. `CUSTOMER_TRENDS` — UTC time-series of customer registrations, PC builds, and enquiries (no PII).
  4. `ENQUIRY_STATISTICS` — Status counts for the selected UTC date filter.
  5. `COMPONENT_CATALOGUE` — Master catalogue SKU, brand, model, approval status, and creation dates.
  6. `INVENTORY_SUMMARY` — Shop component inventory availability status, enablement, and timestamps (no purchase/selling prices).
  7. `FOLLOW_UP_REPORTS` — Per-shop follow-up volume, completion counts, open/overdue backlog, and completion rate %.
  8. `AUDIT_LOGS` — Sanitized governance audit trail entries (`100` most recent matching events).

## Security Safeguards

- **CSV Formula Injection Defense**: `escapeCsvCell` prefixes `' ` to cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r`.
- **Zero PII & Zero Secrets**: Customer emails, phone numbers, street addresses, passwords, tokens, and commercial prices are never exported.
- **Audit Trail**: Every export logs `ADMIN_REPORT_EXPORTED` (`reportType`, `range`, `exportedRows`) to `public.audit_logs`.
