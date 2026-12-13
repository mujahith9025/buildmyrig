# Phase 09 – Shop Enquiry Management, 8-Status System & WhatsApp Actions

**Date:** 2026-12-11  
**Scope:** Task 6 (Inbox & Detail), Task 7 (8-Status System), and Task 8 (WhatsApp Actions with strict delivery honesty).

---

## 1. Enquiry Inbox (`/shop/enquiries`)

- **Filters & Search:**
  - Search input: Enquiry ID (`BMR-ENQ-...`), customer name, phone number, or CPU/GPU model inside build.
  - Status Filter Strip (`flex-wrap` / horizontal scroll): `All`, `New`, `WhatsApp Initiated`, `Contacted`, `Under Discussion`, `Quotation Shared`, `Confirmed`, `Completed`, `Cancelled`.
  - Quick Toggles: `Follow-up Due` (`next_follow_up_at <= NOW()`), `Date Range`.
- **Inbox Card (Mobile) / Row (Desktop):** Shows `BMR-ENQ-...`, Customer Name & City, Core Summary (e.g., `Ryzen 7 9700X · RTX 4070 Super · 650W`), Status Badge, Compatibility Pill, Follow-up Indicator, and Time Ago.

---

## 2. Eight-Status Enquiry System (`Task 7`)

| # | Status Name | DB Enum (`enquiry_status`) | Visual Token | Customer-Safe Display (`CUST-15`) |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **New** | `NEW` | Info Sky (`--color-info-*`) + unread bold dot | `Submitted` |
| **2** | **WhatsApp Initiated** | `WHATSAPP_INITIATED` | Accent Teal (`--color-accent`) | `WhatsApp Opened` |
| **3** | **Contacted** | `CONTACTED` | Primary Cobalt (`--color-primary`) | `Shop Contacted` |
| **4** | **Under Discussion** | `UNDER_DISCUSSION` | Warning Amber (`--color-warning-*`) | `In Progress` |
| **5** | **Quotation Shared** | `QUOTATION_SHARED` | Slate Secondary | `In Progress` *(Masks offline quote wording for price privacy)* |
| **6** | **Confirmed** | `CONFIRMED` | Success Green (`--color-success-*`) | `Confirmed` |
| **7** | **Completed** | `COMPLETED` | Solid Success Green (`CheckCircle2`) | `Completed` |
| **8** | **Cancelled** | `CANCELLED` | Error/Muted (`--color-error-*`) | `Cancelled` |

- **Status History (`enquiry_status_history`):** Every status change appends `{ from_status, to_status, changed_by_user_id, note, created_at }` and renders an immutable vertical timeline inside `/shop/enquiries/[id]`.

---

## 3. Enquiry Detail Screen (`/shop/enquiries/[id]`, `Task 6 & 8`)

### Mobile Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<- Inbox]  BMR-ENQ-20261211-004821    [Copy] |
+-----------------------------------------------+
| STATUS: [ New (v) ]       [ Update Status ]   |
| Customer WhatsApp Link: Opened Dec 11, 14:22  |  <- Click timestamp ONLY
+-----------------------------------------------+
| CUSTOMER DETAILS                              |
|  Mujahith K. · Chennai, TN                    |
|  +91 98765 43210 · mujahith@example.com       |
|  [ Open WhatsApp ]  [ Call ]  [ Customer Prof]|  <- >=44px action buttons
+-----------------------------------------------+
| ADDITIONAL REQUIREMENTS                       |
|  Purpose: Gaming · Timeline: This week        |
|  Notes: "Prefer white sleeved cables"         |
+-----------------------------------------------+
| CONFIGURATION SNAPSHOT (Immutable · 8 Parts)  |
|  [Compatible ✓]  Load: 445W -> Rec PSU: 650W  |
|  · Processor: AMD Ryzen 7 9700X (x1) [InStock]|
|  · Motherboard: MSI B650 Gaming...            |
|  ... (All parts + specs + private cost toggle)|
+-----------------------------------------------+
| INTERNAL SHOP NOTES (Private - Never Shared)  |
|  Quote Ref: [ QT-1042 ]  Follow-up: [Dec 12 ] |
|  [ Add private call note...                 ] |
|  [ Save Private Note ]                        |
+-----------------------------------------------+
| STATUS TIMELINE                               |
|  · Dec 11, 14:20 — Created (NEW)              |
+-----------------------------------------------+
```

---

## 4. Shop-Side WhatsApp Actions & Delivery Honesty (`Task 8`)

1. **Contact Customer on WhatsApp:** Tapping **`Open WhatsApp`** opens `https://wa.me/<customer_digits>?text=<encoded>` pre-filled with:
   ```text
   Hello <Customer Name>, this is <Shop Name> regarding your BuildMyRig Enquiry <BMR-ENQ-20261211-004821> (<Core CPU/GPU summary>).
   ```
   and optionally prompts the shop owner `"Mark status as WhatsApp Initiated / Contacted?"`.
2. **Contact History Indicator (`Honest Telemetry`):**
   - Displays `Customer WhatsApp Click: Opened on <timestamp>` (or `Not clicked yet`) and `Shop Outbound WhatsApp Clicks: <count> (Last clicked <timestamp>)`.
   - **Strict Rule:** UI **never** claims `"WhatsApp Message Delivered"`, `"Sent"`, or `"Read"`—explicitly noting *"Click-to-Chat opens WhatsApp externally; delivery is unverified without Cloud API."*
