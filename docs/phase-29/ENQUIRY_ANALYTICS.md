# Phase 29 – Platform Enquiry & Customer Aggregate Analytics

## Platform Enquiry Reporting (`enquiryAnalytics`)

- **By Date (`timeSeries`)**: Daily granularity (`YYYY-MM-DD`) for `TODAY` through `PREVIOUS_MONTH` windows; monthly (`YYYY-MM`) for `CURRENT_YEAR`, `ALL`, and `CUSTOM`. Tracks created, converted (`CONFIRMED` / `COMPLETED`), and cancelled counts alongside customer signups, shop approvals, PC builds, catalogue additions, and inventory updates.
- **By Status (`byStatus`)**: Counts across all 8 canonical `EnquiryStatus` stages.
- **By PC Purpose (`byPurpose`)**: Aggregates `configuration_snapshot.purpose` mapped through `PC_BUILD_PURPOSE_LABELS`.
- **Active Enquiry Aging (`agingBuckets`)**: Groups active non-`COMPLETED`, non-`CANCELLED` enquiries inside the selected window into `< 1 day`, `1–3 days`, `4–7 days`, and `> 7 days` without altering their status.

## Customer Aggregate Analytics (`customerAnalytics` — Zero PII)

Reports aggregate metrics only:
- `totalRegistered`, `newRegistrationsInWindow`, `activeCustomers`
- `customersWithSavedBuilds` (`DISTINCT customer_id` in `pc_builds`)
- `customersWithEnquiries` (`DISTINCT customer_id` in `enquiries`)
- `customersWithCompletedEnquiries` (`DISTINCT customer_id` where `status = 'COMPLETED'`)
- `topCities`: Top 8 aggregate city counts derived from `profiles.default_city`.
Personal customer email, phone, and street addresses are never included.
