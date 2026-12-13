# Phase 28 – Report Export Specification (CSV)

## Endpoint: `GET /api/v1/shop/reports/export`

- **Authorization**: Requires `SHOP_REPORTS_EXPORT` (`OWNER` or `MANAGER` of an approved shop; `STAFF`, other shops, and customers receive `403 FORBIDDEN`).
- **Rate Limit**: 20 exports per 60 seconds per user.
- **Query Scope**: Strictly scoped to `eq("shop_id", scoped.shopId)` and `.is("deleted_at", null)`, applying selected `range`, `fromDate`, `toDate`, and `status` filters.

## Included Columns (Privacy-Safe)

1. `Enquiry Ref` (`enquiry_no`)
2. `Build Name` (`build_name`)
3. `Customer City` (`customer_contact_snapshot.city`)
4. `Status` (`status`)
5. `Compatibility` (`compatibility_status`)
6. `Estimated Load (W)` (`estimated_load_watts`)
7. `Recommended PSU (W)` (`recommended_psu_watts`)
8. `Created At` (`created_at`)
9. `Last Updated` (`updated_at`)

## Excluded Fields & Security Protections

- **Excluded**: Customer phone numbers, email addresses, street/pincode addresses, private shop internal notes, quotation references, and all commercial pricing/costs.
- **CSV Formula Injection Defense**: `escapeCsvCell` prepends `'` to any value beginning with `=`, `+`, `-`, `@`, tab, or carriage return, and properly RFC-4180 quotes values containing commas, quotes, or newlines.
- **Audit Trail**: Every export appends `SHOP_REPORT_EXPORTED` to `audit_logs` with exported count and filter range.
