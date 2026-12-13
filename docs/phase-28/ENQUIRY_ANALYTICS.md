# Phase 28 – Enquiry Analytics & Aging

## Shop Reports & Analytics (`/shop/reports` & `GET /api/v1/shop/reports`)

Calculated live from PostgreSQL rows in `src/services/shop-reports.service.ts`:

- **Date Filters** (`resolveReportDateWindow`):
  - `TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`, `CURRENT_MONTH`, `CUSTOM` (`fromDate`–`toDate`), `ALL`
  - **Date Basis**: All enquiry funnel counts, conversion rates, cancellation rates, and monthly trends are grouped by `enquiries.created_at`. Active follow-up counts (`Pending`, `Due Today`, `Overdue`, `Completed`) evaluate current shop `enquiry_follow_ups`.

- **Enquiry Aging Buckets**:
  - Active non-`COMPLETED`, non-`CANCELLED` enquiries grouped by elapsed age since `created_at`:
    - `< 1 day` (`LT_1_DAY`)
    - `1–3 days` (`DAYS_1_TO_3`)
    - `4–7 days` (`DAYS_4_TO_7`)
    - `> 7 days` (`GT_7_DAYS`)
  - Enquiries older than 3 days surface in `stalledEnquiries` for review without ever automatically modifying or cancelling enquiry statuses.

## Super Admin Platform Visibility (`/admin/analytics`, `/admin/enquiries`, `GET /api/v1/admin/analytics`)

`getAdminPlatformEnquiryAnalytics` provides authorized Super Admin oversight across platform enquiry volume, per-shop breakdown, status distribution, follow-up backlogs, and monthly trends while keeping shop internal notes and commercial pricing excluded. Shop owners and customers receive `403 FORBIDDEN`.
