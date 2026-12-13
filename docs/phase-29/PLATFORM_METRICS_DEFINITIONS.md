# Phase 29 – Platform Metrics Definitions & Calculation Rules

## Documented Timezone & Date Basis

- **Timezone**: `UTC` (`00:00:00.000Z` through `23:59:59.999Z`).
- **Date Column**: Each record's `created_at` timestamp determines inclusion inside `TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`, `CURRENT_MONTH`, `PREVIOUS_MONTH`, `CURRENT_YEAR`, and `CUSTOM` windows (except `approved_at` for shop approval trends and `shop_components.updated_at` for inventory update activity).

## Core Formulas

| Metric | Numerator | Denominator | When Denominator is 0 |
| :--- | :--- | :--- | :--- |
| **Enquiry Conversion Rate** | Enquiries in window with `status IN ('CONFIRMED', 'COMPLETED')` | All non-deleted enquiries created in the window | `null` (`"Unavailable"`) |
| **Completion Rate** | Enquiries in window with `status = 'COMPLETED'` | Enquiries in window with `status IN ('CONFIRMED', 'COMPLETED')` | `null` (`"N/A"`) |
| **Cancellation Rate** | Enquiries in window with `status = 'CANCELLED'` | All non-deleted enquiries created in the window | `null` (`"N/A"`) |
| **Follow-Up Completion Rate** | Follow-ups created in window with `status = 'COMPLETED'` | All follow-ups created in the window | `null` (`"Unavailable"`) |
| **Average First-Response Time** | Sum of `(firstShopContactTimestamp - enquiry.created_at)` in hours | Enquiries in window having at least one recorded shop contact or outreach status event (`sampleSize > 0`) | `null` (`"Unavailable"`) |

Metrics are never fabricated from missing timestamps; `responseSampleSize` is always surfaced alongside `avgResponseHours`.
