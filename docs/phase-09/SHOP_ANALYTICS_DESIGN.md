# Phase 09 – Shop Reports & Analytics Design (`/shop/reports`)

**Date:** 2026-12-11  
**Scope:** Task 9 — Shop-scoped analytics & CSV reporting.  
**Data Integrity Rule:** Never invent business performance metrics. Design previews clearly distinguish **Sample Wireframe Placeholders** from live database aggregations (`WHERE shop_id = authShopId`), and render clean empty states when counts equal `0`.

---

## 1. Report Modules & Data Sources

| Module | Real Database Source (`shop_id = authShopId`) | Visualization & Export |
| :--- | :--- | :--- |
| **1. Enquiry Statistics** | Total enquiries, New (`NEW`), Active (`WHATSAPP_INITIATED`..`CONFIRMED`), Completed (`COMPLETED`), Cancelled (`CANCELLED`) in selected date range (`7d` / `30d` / `90d` / `All`). | `4`-card KPI Strip (`tabular-nums`); percentage rates shown only when `total >= 1` (`0` shows `"—"`). |
| **2. Enquiry Status Distribution** | `COUNT(*)` grouped by `enquiries.status` (`8` statuses). | Horizontal segmented bar chart (mobile) / Donut + legend table (desktop). |
| **3. Customer Activity** | Unique customers, repeat enquiry customers (`COUNT(enquiries) > 1`), and WhatsApp Click-to-Chat open rate (`whatsapp_opened_at IS NOT NULL / total`). | Summary list + recent customer activity table. |
| **4. Popular Component Categories & Top Parts** | `enquiry_items` joined to `enquiries` (`WHERE shop_id = authShopId`) grouped by `category_slug` & `model_name`. | Ranked bar list (Top 10 requested CPUs, GPUs, Motherboards, Cabinets). |
| **5. Inventory Overview** | `shop_components` counts grouped by `availability_status` (`IN_STOCK`, `ON_ORDER`, `OUT_OF_STOCK`) & `is_enabled`. | Stacked progress bar + `"View Out-of-Stock Items"` quick link (`/shop/inventory?status=OUT_OF_STOCK`). |
| **6. Monthly Enquiry Trends** | `DATE_TRUNC('month', created_at)` grouped counts over last `6` / `12` months. | Responsive Bar/Area chart (`Recharts`, `min-h-[220px]`) + CSV download button (`shop_enquiries_report_<YYYY-MM>.csv`). |

---

## 2. Wireframe Preview (Labeled Sample Layout Only)

```text
+---------------------------------------------------------------+
| Shop Reports & Analytics   [Last 30 Days v]   [Export CSV]    |
| *Preview uses sample layout labels; live numbers query DB*    |
+---------------------------------------------------------------+
| [Total: 42*]   [Active: 14*]   [Completed: 19*]  [WA Clicks%] |
+---------------------------------------------------------------+
| ENQUIRY STATUS DISTRIBUTION   | MONTHLY ENQUIRY TREND         |
|  New               [==]  (4*) |  Jul..Dec vertical bars       |
|  Contacted         [====](8*) |  (Computed from enquiries)    |
|  Quotation Shared  [===] (6*) |                               |
|  Completed         [=====](19)|                               |
+-------------------------------+-------------------------------+
| TOP REQUESTED COMPONENTS      | INVENTORY HEALTH              |
|  1. Ryzen 7 9700X    (14 req) |  In Stock: 278* | On Order: 24|
|  2. RTX 4070 Super   (11 req) |  Out of Stock: 10* [Fix ->]   |
+---------------------------------------------------------------+
```

- **Zero-Data Empty State:** Newly approved shops with `0` enquiries render clean `"No enquiry data for this period yet"` cards alongside real live Inventory Overview counts (which already reflect their stocked components).
- **Private Margin Summary (`UD-04`):** If `shop_component_commercials` & `enquiry_internal_notes.internal_quoted_total_paise` are enabled, renders strictly in a shop-private collapsible card (`"Private Commercial Summary"`).
