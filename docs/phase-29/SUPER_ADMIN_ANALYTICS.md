# Phase 29 – Super Admin Dashboard & Platform Analytics

## Overview

Phase 29 expands the existing Super Admin dashboard (`/admin/dashboard`) and platform analytics pages (`/admin/analytics`, `/admin/shop-performance`, `/admin/enquiries`, `/admin/audit-logs`) with comprehensive, real-database analytics without compromising shop autonomy or customer privacy.

## Dashboard & Portal Pages

1. **Super Admin Overview (`/admin/dashboard`)**
   - Displays 12 platform & operational statistics: Total Customers, Active Customers, Registered Shops, Approved Shops, Pending Approvals, Rejected/Suspended Shops, Shop Owners, Master Components, Categories, Saved PC Builds, Submitted Enquiries, and Active / Overdue Follow-Ups.
   - Displays the 8-state Enquiry Pipeline breakdown (`NEW` through `CANCELLED`), unread admin notifications, quick governance links, and recent audit events.
2. **Platform Analytics Hub (`/admin/analytics`)**
   - Multi-tab interface (`Platform Trends`, `Shop Performance`, `Customer Analytics`, `Enquiry Analytics`, `Activity Feed`) with 8 UTC date range filters (`TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`, `CURRENT_MONTH`, `PREVIOUS_MONTH`, `CURRENT_YEAR`, `CUSTOM`, `ALL`) and 8 CSV report exports.
3. **Shop Performance Directory (`/admin/shop-performance`)**
   - Dedicated view for filtering and inspecting every registered shop's approval state, active visibility, enquiry counts, conversion rate, and follow-up completion.
4. **Enquiry Monitoring (`/admin/enquiries`)**
   - Opens directly on platform-wide enquiry funnel, purpose distribution, aging buckets, and conversion/response definitions.
5. **Immutable Audit Logs (`/admin/audit-logs`)**
   - Server-filtered, paginated viewer supporting Actor User ID, Actor Role, Action Name, Entity Table, Date Range (`fromDate`–`toDate`), secret-scrubbed summaries, and CSV export.

## Access Control

All pages call `requirePageAccess(["SUPER_ADMIN"], { loginPath: "/admin/login" })`, and all services/APIs enforce `assertRoleAccess(actor, ["SUPER_ADMIN"])` / `requireSuperAdmin()`, returning `403 FORBIDDEN` to shop owners and customers.
