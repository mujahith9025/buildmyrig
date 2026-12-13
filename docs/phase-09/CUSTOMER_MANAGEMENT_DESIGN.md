# Phase 09 – Shop Customer Management Design (`/shop/customers`)

**Date:** 2026-12-11  
**Scope:** Task 5 — Shop-authorized customer directory, contact records, shop-scoped enquiry & build history, activity timeline, and private internal notes.  
**Data Isolation Mandate:** Queries filter strictly `WHERE shop_id = authShopId`. Shop A can **never** view customers who only enquired with Shop B, nor see any customer's activity with competing shops.

---

## 1. Customer List (`/shop/customers`)

### Mobile Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<-] Customers (Shop Authorized)              |
+-----------------------------------------------+
| [Search customer name, phone, city...    (x) ]|
| Sort: [ Most Recent Enquiry v ]               |
+-----------------------------------------------+
| +-------------------------------------------+ |
| | Mujahith K. · Chennai                     | |
| | +91 98765 43210 · mujahith@example.com    | |
| | 2 Enquiries · Last: Dec 11 [Under Discuss.]| |
| | [ Call ]  [ WhatsApp ]  [ View Profile -> ]| |  <- >=44px tap actions
| +-------------------------------------------+ |
| +-------------------------------------------+ |
| | Priya S. · Coimbatore                     | |
| | +91 98111 22334 · priya@example.com       | |
| | 1 Enquiry · Last: Dec 09 [New]            | |
| | [ Call ]  [ WhatsApp ]  [ View Profile -> ]| |
| +-------------------------------------------+ |
+-----------------------------------------------+
```

- **Desktop (`>= 1024px`):** Clean searchable `<table>` displaying `Customer Name`, `Phone / Email`, `City`, `Enquiries to Shop`, `Latest Status`, `Last Activity`, and `Quick Actions` (`Call`, `WhatsApp`, `Inspect`).

---

## 2. Customer Detail Screen (`/shop/customers/[id]`)

1. **Authorized Contact Card:** Customer full name, phone (`tel:` link), email (`mailto:`), city/address submitted on enquiries, and one-tap `"Message on WhatsApp"` action.
2. **Previous Enquiries (Shop-Scoped Only):** Chronological list of all `enquiries` submitted by this customer **to `ownShop.id` only**, showing `BMR-ENQ-...`, date, build title, status badge, and direct link to `/shop/enquiries/[id]`.
3. **Saved Configurations Submitted to This Shop:** Expandable hardware snapshots (`enquiry_items`) from each enquiry (displaying exact parts, compatibility badge, and recommended PSU wattage — never showing customer's unsent private drafts from `/my-builds`).
4. **Customer Activity Timeline:** Merged chronological stream of enquiries submitted, WhatsApp Click-to-Chat link-open timestamps (`"Customer opened WhatsApp link on Dec 11, 14:22"`), and status milestones.
5. **Private Internal Customer Notes:** Shop Owner can view/add notes across this customer's interactions (`enquiry_internal_notes` aggregated or customer-level shop note, strictly hidden from customers and other shops).
