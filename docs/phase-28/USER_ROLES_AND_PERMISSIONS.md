# Phase 28 – User Roles & Permissions Matrix

## Shop Member Roles (`src/lib/auth/permissions.ts`)

| Capability / Permission | Shop `OWNER` | Shop `MANAGER` | Shop `STAFF` | `CUSTOMER` | `SUPER_ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| View Follow-Up Dashboard (`SHOP_ENQUIRY_VIEW`) | Yes | Yes | Yes | No | Platform aggregate only |
| Create / Complete / Reschedule / Cancel Follow-Ups (`SHOP_ENQUIRY_MANAGE`) | Yes | Yes | Yes | No | No (audit read-only) |
| Sync Internal Shop Reminders (`SHOP_ENQUIRY_VIEW`) | Yes | Yes | Yes | No | No |
| View Shop Performance Reports (`SHOP_REPORTS_VIEW`) | Yes | Yes | **No (`403`)** | No | No (uses Admin view) |
| Export Privacy-Safe CSV Reports (`SHOP_REPORTS_EXPORT`) | Yes | Yes | **No (`403`)** | No | No |
| View Customer-Visible Enquiry Timeline | Yes (own shop) | Yes (own shop) | Yes (own shop) | Own enquiries only | Platform metadata only |
| View Shop-Internal Communication & Follow-Up Logs | Yes (own shop) | Yes (own shop) | Yes (own shop) | **Never** | **Never** |
| View Platform-Wide Enquiry Analytics (`/admin/analytics`, `/api/v1/admin/analytics`) | **No (`403`)** | **No (`403`)** | **No (`403`)** | **No (`403`)** | **Yes** |
