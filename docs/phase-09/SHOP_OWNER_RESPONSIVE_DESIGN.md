# Phase 09 – Shop Owner Mobile-First & Responsive Design

**Date:** 2026-12-11  
**Scope:** Task 11 — Mobile-first specifications for every Shop Owner page (`320px–1440px`) ensuring shop owners can respond to enquiries on the showroom floor or on the go.

---

## 1. Responsive Page Adaptation Matrix

| Shop Page | Mobile (`320px–767px`) | Tablet (`768px–1023px`) | Desktop (`>= 1024px`) |
| :--- | :--- | :--- | :--- |
| **Login / Apply / Pending** | Single-column centered (`px-4`), `16px` inputs, `48px` CTAs, large `56px` document upload button. | Centered `max-w-lg` card (`px-6`). | Split or centered `max-w-xl` card. |
| **Dashboard** | `2×2` KPI tiles → full-width Quick Actions → stacked Recent Activity cards → Inventory bar. | `4`-col KPI row → `2`-col Activity & Inventory split. | `240px` Sidebar + `4`-col KPIs + `2`-col main workspace. |
| **Enquiry Inbox** | **Card-Stack View** (replaces dense table): `BMR-ENQ` ID, Customer, Status pill, Part summary, tap-to-open. Horizontal status chips (`>= 44px`). | `2`-col cards or `overflow-x-auto` compact table + Drawer menu. | Full sortable multi-column `<table>` with sticky header. |
| **Enquiry Detail** | Stacked sections + **Sticky Bottom Action Bar** (`[Update Status]`, `[WhatsApp]`, `[Call]`) above bottom dock (`pb-36`). | Sticky top action header + `2`-col Customer/Requirements + Snapshot. | `2`-col split (`Customer + Snapshot + Timeline` left; `Status + Private Notes + WhatsApp` sticky right `360px`). |
| **Inventory Mgmt** | Stacked `InventoryCard` with thumb, SKU, `44px` `In Shop` Switch, `Stock` Select, and `Specs`/`Private Cost` buttons (zero horizontal table scroll). | `2`-col compact cards or table. | Filter toolbar + dense multi-column `<table>` with inline status selects and right slide-over Spec/Cost Drawer. |
| **Customers & Detail** | Searchable `CustomerCard` stack with direct `Call` & `WhatsApp` buttons (`>= 44px`). | `2`-col or compact table. | Master table + detail page (`2`-col contact + shop-scoped history). |
| **Profile & Settings** | Single-column forms (`16px` inputs), stacked logo/banner uploaders, full-width `"Preview Customer View"` sheet. | `2`-col form fields (`City` + `Pincode`). | `max-w-4xl` structured form + live side-by-side Customer Preview panel. |
| **Reports & Analytics** | `2×2` KPIs + full-width stacked responsive charts (`min-h-[220px]`) + top-parts list. | `2`-col chart grid. | `4`-col KPIs + `2×2` interactive charts + CSV export toolbar. |

---

## 2. Mobile Ergonomics & Non-Overflow Guarantees

1. **Sticky Enquiry Triage on Mobile:** Shop owners responding from a phone in-store can update enquiry status, call, or tap `"Open WhatsApp"` directly from the sticky bottom bar on `/shop/enquiries/[id]` without scrolling past 12 components.
2. **No Horizontal Overflow (`0px`):** All long strings (`SKUs`, `email`, `BMR-ENQ-...`, `specs`) use `min-w-0` + `break-words` / `truncate`, and charts use responsive container widths (`w-full`).
3. **Table-to-Card Rule:** Zero cramped 7-column tables on `< 768px` mobile screens—every tabular screen converts cleanly to structured touch cards (`>= 44×44px` action buttons).
