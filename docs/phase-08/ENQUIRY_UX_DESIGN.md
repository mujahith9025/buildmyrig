# Phase 08 – Customer Enquiry & WhatsApp Experience Design

**Date:** 2026-12-11  
**Scope:** Task 9 (Enquiry Review, Confirmation, WhatsApp Action, Enquiry History) & Task 11 (UI States).  
**Critical Honesty & Privacy Rules:** Zero prices/quotations/totals shown; UI must explicitly state that opening WhatsApp does **not** confirm a message was sent until the user taps Send.

---

## 1. Enquiry Review Page (`/builder/enquire`)

### Mobile Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<- Back to Builder]  Review & Send Enquiry   |
+-----------------------------------------------+
| SELECTED SHOP                                 |
|  Apex PC Systems · Chennai, TN  [Verified]    |
+-----------------------------------------------+
| YOUR CONTACT DETAILS (Autofilled from Profile)|
|  Full Name *   [ Mujahith K.                ] |
|  Phone *       [ +91 98765 43210            ] |
|  Email *       [ mujahith@example.com       ] |
|  City *        [ Chennai                    ] |
|  [x] Save changes to my profile               |
+-----------------------------------------------+
| ADDITIONAL REQUIREMENTS (Optional)            |
|  Timeline      [ Within this week        v ]  |
|  Notes / Usage [ Prefer white sleeved cables ]|
+-----------------------------------------------+
| PC CONFIGURATION SUMMARY (8 Parts · 650W PSU) |
|  [Compatible ✓]  Est. Load: 445W -> PSU: 650W |
|  · CPU: AMD Ryzen 7 9700X           [In Stock]|
|  · Motherboard: MSI B650 Gaming...  [In Stock]|
|  ... (Expand/Collapse Full 8-Part List) ...   |
+-----------------------------------------------+
| [      Submit Enquiry to Apex PCs (48px)    ] |
+-----------------------------------------------+
```

- **Profile Autofill Behavior:** Loads `profiles` + default `customer_addresses` immediately (`CUST-03`), saving ~60% typing on mobile while allowing per-enquiry edits.
- **Pre-Submit Safety:** Re-verifies shop approval, stock availability, and compatibility server-side (`rpc.submit_enquiry`). If a part went `OUT_OF_STOCK` right before submit, displays `Conflict` recovery banner with 1-tap `"Return to Builder & Swap"`.

---

## 2. Enquiry Confirmation & WhatsApp Screen (`/my-enquiries/[id]`)

```text
+-----------------------------------------------+
| ENQUIRY SUBMITTED                             |
|  [✓] Enquiry Saved to Apex PC Systems         |
|  Enquiry ID:  BMR-ENQ-20261211-004821  [Copy] |
+-----------------------------------------------+
| CONTACT SHOP ON WHATSAPP                      |
|  [  Open WhatsApp to Message Apex PCs  ] (48px|
|  [  Copy Pre-Filled Message Text       ] (44px|
|  Note: Clicking "Open WhatsApp" launches your |
|  WhatsApp app with your build pre-filled.     |
|  Your message is only sent after you tap Send |
|  inside WhatsApp.                             |
+-----------------------------------------------+
| SUBMITTED CONFIGURATION SNAPSHOT (Locked)     |
|  Status: Submitted · Saved Dec 11, 2026       |
|  · CPU: AMD Ryzen 7 9700X (Qty 1)             |
|  · ... (Immutable historical hardware list)   |
+-----------------------------------------------+
```

### Required Honesty & Tracking Behavior (`Task 9`)
1. **Prominent WhatsApp Action:** Clicking `"Open WhatsApp to Message <Shop>"` fires `POST /api/v1/enquiries/:id/whatsapp-open` (recording `whatsapp_opened_at`) and opens `https://wa.me/<digits>?text=...` containing Enquiry ID, Shop Name, Customer Name/Phone/City, Component List, Compatibility & Recommended PSU (**zero prices**).
2. **Explicit Delivery Disclaimer:** UI displays clear note: *"Opening WhatsApp does not automatically send your message—tap Send inside WhatsApp to start chatting. Your enquiry is already saved in Apex PC Systems' dashboard."*
3. **Copy Fallback:** `"Copy Pre-Filled Message Text"` copies the formatted message cleanly for customers without WhatsApp installed on their current device.

---

## 3. Enquiry History (`/my-enquiries`)

- Chronological mobile card list showing `BMR-ENQ-...`, Shop Name, Build Name, Submission Date, Customer-Safe Status (`Submitted`, `Viewed by Shop`, `In Progress`, `Completed / Closed` — never exposing shop internal quote terminology), and `"View Snapshot & WhatsApp"`.
- **Empty State:** `"No enquiries submitted yet"` + `"Configure Your First PC"` CTA.
- **Offline / Error / Session Expired States:** Cached/last-viewed list warning when offline; clear retry on network error; `/login?reason=session_expired` on `401`.
