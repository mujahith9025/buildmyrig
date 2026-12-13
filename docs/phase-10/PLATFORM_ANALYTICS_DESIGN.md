# Phase 10 – Platform Analytics & Reports Design (`/admin/analytics`)

**Date:** 2026-12-11  
**Scope:** Task 8 — Platform-wide growth, approval trends, enquiry volume, category demand, and downloadable weekly/monthly reports.  
**Data Integrity Rule:** Never display invented live analytics. Every wireframe below marks illustrative labels as `[Sample Preview Placeholder]`; production charts read strictly from PostgreSQL aggregations and show clean zero-states when no data exists.

---

## 1. Platform Analytics Modules

| Report Module | Underlying Database Metric | Time Granularity & Filters |
| :--- | :--- | :--- |
| **1. Customer Growth** | Cumulative & new `profiles` (`role = 'CUSTOMER'`) per period | Weekly / Monthly, City |
| **2. Shop Growth** | Cumulative & new `shops` by `approval_status` (`APPROVED`, `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`) | Weekly / Monthly, State/City |
| **3. Shop Approval Trends** | `shops` reviewed (`APPROVED` vs `REJECTED`) & median review turnaround time (`reviewed_at - created_at`) | Weekly / Monthly |
| **4. Enquiry Volume** | Total `enquiries` submitted platform-wide & average enquiries per active shop | Daily / Weekly / Monthly, Shop, City |
| **5. Enquiry Status Distribution** | Breakdown across all `8` statuses (`NEW`, `WHATSAPP_INITIATED`, `CONTACTED`, `UNDER_DISCUSSION`, `QUOTATION_SHARED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`) | Date Range, Shop |
| **6. Popular Component Categories & Top Parts** | `enquiry_items` & `pc_build_items` counts grouped by `category_slug`, `brand`, and `model_name` | Date Range, Purpose (`Gaming`, `Creator`, `AI`) |
| **7. Platform Activity Summary** | Saved builds created, WhatsApp Click-to-Chat link-open rate (`whatsapp_opened_at IS NOT NULL / total`), active shop stock coverage | Weekly / Monthly |
| **8. Weekly & Monthly Exportable Reports** | Server-generated CSV exports (`bmr_platform_weekly_<date>.csv`, `bmr_platform_monthly_<month>.csv`) | Weekly / Monthly presets |

---

## 2. Analytics Layout Wireframe (Sample Preview Markers)

```text
+-----------------------------------------------------------------------------+
| Platform Analytics    [Period: Monthly v] [Last 6 Months v] [Export CSV]    |
| *Design preview placeholders (*) only; live view computes from PostgreSQL*  |
+-----------------------------------------------------------------------------+
| [New Customers: +180*] [Approved Shops: +6*] [Enquiries: 310*] [WA Open: 74%*]|
+-----------------------------------------------------------------------------+
| CUSTOMER & SHOP GROWTH (Monthly)     | ENQUIRY VOLUME & APPROVAL TRENDS     |
|  Line/Area chart (Customers vs Shops)|  Bar chart (Submitted vs Completed)  |
+--------------------------------------+--------------------------------------+
| ENQUIRY STATUS DISTRIBUTION (8)      | POPULAR COMPONENT CATEGORIES         |
|  Segmented Donut + Status Table      |  1. Processor  2. GPU  3. Motherboard|
+--------------------------------------+--------------------------------------+
```

- **Zero-Data State:** Before launch activity accumulates, charts render empty axes with `"No platform activity recorded for this period yet"` rather than synthetic mock curves.
