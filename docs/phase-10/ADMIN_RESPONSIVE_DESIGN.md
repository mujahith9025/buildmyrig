# Phase 10 – Responsive Super Admin Experience (`320px–1440px`)

**Date:** 2026-12-11  
**Scope:** Task 11 — Ensuring every Super Admin workflow (shop approvals, user moderation, catalogue edits, enquiry monitoring, audit inspection, settings) remains crisp and operable on mobile and tablet as well as desktop.

---

## 1. Navigation & Layout Transformation

- **Desktop (`>= 1024px`):** Persistent `240px` left Sidebar (`Overview`, `Shops`, `Users`, `Categories`, `Components`, `Enquiries`, `Analytics`, `Audit Logs`, `Settings`) + `60px` Top Header (`MFA Verified` badge, Pending Queue indicator, Admin Menu).
- **Tablet & Mobile (`320px–1023px`):**
  - Left Sidebar collapses cleanly into a **`280px` Slide-Out Navigation Drawer** opened via a sticky `44×44px` top-left Hamburger button (`aria-label="Open admin navigation"`).
  - Compact `56px` mobile header displays current section title + Pending Shop count badge + Account/MFA status icon.

---

## 2. Responsive Tables, Mobile Cards & Moderation Flows

| Admin Component | Mobile (`< 768px`) Behavior | Desktop (`>= 768px` / `1024px`) Behavior |
| :--- | :--- | :--- |
| **Shop Approval Queue, Users, Enquiries, Audit Logs** | **Card-Stack Default:** Converts multi-column rows into scannable cards (`Name / ID`, `Status Badge`, `Key Date/Count`, full-width `44px` `"Inspect"` CTA), with an optional `"Table View"` horizontal scroll toggle (`overflow-x-auto`) for power users. | Full sortable multi-column `<table>` with sticky header and right-hand slide-over detail drawer. |
| **Search & Filters** | Sticky full-width Search input (`16px`) + `"Filters (N)"` button opening a **Bottom Sheet** (`Status`, `Role`, `Category`, `Date Range`, `Apply`). | Inline horizontal filter bar above the table. |
| **Confirmation Dialogs (`Approve`, `Reject`, `Suspend`, `Role Change`)** | Centered/bottom-anchored modal (`w-[calc(100vw-32px)]`), `16px` mandatory reason textarea, `48px` stacked `Confirm` & `Cancel` buttons. | Centered `max-w-md` modal (`p-6`). |
| **Forms (`Component Editor`, `Category Schema`, `Platform Settings`)** | Single-column stacked fields (`16px` mobile font preventing zoom), grouped inside collapsible accordions (`Identity`, `Compatibility Specs`, `Images`) + sticky bottom `Save` bar. | `2`-column structured form sections (`max-w-4xl`) with side readiness summary. |
| **KPI Cards & Charts** | `2×2` KPI tiles (`px-4`), stacked full-width responsive charts (`min-h-[220px]`). | `3`-col / `6`-col KPI strip + `2`-col chart grid. |

**Zero-Overflow Guarantee:** Long UUIDs, `BMR-ENQ-...` IDs, SKU codes, and JSON audit diffs use `font-mono break-all` or `overflow-x-auto` containers inside drawers so the page viewport never overflows horizontally (`scrollWidth <= innerWidth` across `320px–1440px`).
