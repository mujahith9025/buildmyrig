# Phase 02 – Enquiry & WhatsApp Integration Requirements

**Audit Date:** 2026-12-11  
**Scope:** End-to-end Customer Enquiry submission, immutable hardware snapshot persistence, Shop Owner Inbox routing, and WhatsApp Click-to-Chat integration (`ENQ-01`..`ENQ-04`).  
**Honesty Rule:** Opening a `wa.me` Click-to-Chat URL **never** constitutes proof of WhatsApp message delivery or receipt.

---

## 1. Mandatory 10-Step Enquiry & WhatsApp Workflow (`ENQ-01`)

- **Description:** Converts a customer's configured PC build for an approved shop into a persistent, immutable enquiry record and prepares a WhatsApp Click-to-Chat message to the selected shop.
- **User Role:** `CUSTOMER` (triggers submission) → System (validates & persists) → `SHOP_OWNER` (receives in Inbox).
- **Data Requirements:** `users` (customer profile), `shops` (active approved shop + `whatsappNumber`), `saved_builds`, `shop_component_inventory`, `enquiries`, `enquiry_items`.
- **Dependencies:** `CUST-03`, `CUST-05`, `CUST-09`, `CUST-10`, `CUST-11`, `SHOP-03`, `SHOP-04`.

### Exact 10-Step System Behavior

| Step | Actor | Required Validation / System Action | Failure / Edge Handling |
| :---: | :--- | :--- | :--- |
| **1** | System | **Validate Customer:** Verify authenticated `CUSTOMER` session, `accountStatus === 'ACTIVE'`, and completeness of autofilled contact details (`name`, valid `phone`, `email`, `city`). | `401` if unauthenticated (preserve draft); `403` if suspended; inline prompt if phone/city missing. |
| **2** | System | **Validate Selected Shop:** Verify `shopId` exists, `approvalStatus === 'APPROVED'`, `isActive === true`, and `whatsappNumber` is valid E.164 format. | `409 Conflict` / clear error if shop was suspended or disabled mid-session; prompt customer to choose another approved shop. |
| **3** | System | **Validate Submitted Configuration:** Re-run server-side compatibility engine (`COMPAT-01`), PSU wattage calculation (`PSU-01`), and `shop_component_inventory` availability check for every component at `shopId`. | Reject submission (`422`) with exact list of incompatible or `OUT_OF_STOCK` / disabled items; if warnings exist, require explicit warning acknowledgment flag. |
| **4** | System | **Save / Sync Build:** Upsert or finalize the customer's `saved_builds` record inside the same DB workflow so the customer can also revisit/edit the build later in `My Builds`. | Rollback transaction cleanly on DB error; never leave orphaned build items. |
| **5** | System | **Create Unique Enquiry ID:** Generate a collision-free, human-readable identifier (e.g., `BMR-ENQ-YYYYMMDD-XXXXXX`, unique DB constraint) and insert the `enquiries` record with `status = 'NEW'` and `customerContactSnapshot`. | Enforce anti-spam rate limit / duplicate cooldown (`UD-05`) returning `429` with `retryAfterSeconds`. |
| **6** | System | **Save Historical Component Snapshot:** Copy every selected component's `componentId`, `categorySlug`, `brand`, `modelName`, `skuCode`, `quantity`, `keyTechnicalSpecs` (JSON), `shopAvailabilityAtSubmit`, and calculated `wattage` into immutable `enquiry_items` rows. **Zero price/cost fields stored or projected to customer.** | Master catalogue edits, price edits, or customer build edits later **never** mutate `enquiry_items`. |
| **7** | System | **Generate WhatsApp Click-to-Chat URL:** Construct `https://wa.me/<digits_only_shop_whatsapp>?text=<URL_encoded_message>` server-side (or deterministically via validated helper). | Validate URL length (`<= 4,000` chars); if part list is unusually long, condense spec details while keeping every `Brand + Model + Qty` intact. |
| **8** | System | **Populate Relevant Customer & Config Info:** Include `Enquiry ID`, `Shop Name`, `Customer Name`, `Phone`, `City`, `Purpose` (if set), numbered component list by category, `Compatibility Status`, `Estimated Load / Recommended PSU (W)`, and optional customer `Remarks` (**strictly zero prices/budgets/totals**). | Sanitize/strip control characters and avoid leaking internal DB UUIDs or private shop fields. |
| **9** | Customer | **Open WhatsApp for Manual Send:** Present a prominent `"Open WhatsApp to Send"` CTA on the enquiry confirmation screen (plus `"Copy Message"` fallback). Clicking opens the `wa.me` link in WhatsApp app / WhatsApp Web for the customer to **manually review and tap Send**. Record `whatsappOpenedAt` via lightweight click-tracking endpoint (`ENQ-02`). | **Never** auto-mark the message as "Sent" or "Delivered". UI clearly reads: *"WhatsApp will open with your pre-filled build — tap Send in WhatsApp to start chatting with <Shop Name>."* |
| **10** | Shop Owner | **Display Enquiry in Shop Dashboard:** Enquiry immediately appears in the selected shop's Inbox (`SHOP-07`) with `NEW` badge, customer contact card, full immutable component snapshot (`SHOP-08`), compatibility/PSU telemetry, and `whatsappOpenedAt` click indicator (labeled accurately as *"WhatsApp link opened by customer"* or *"Not opened yet"*). | Shop Owners only see enquiries where `enquiry.shopId === auth.shopId`. |

---

## 2. WhatsApp Message Template Specification (`ENQ-02`)

```text
Hello <Shop Name>, I submitted a custom PC enquiry on BuildMyRig.

Enquiry ID: <BMR-ENQ-20261211-004821>
Customer: <Full Name> (<City>)
Phone: <Phone>

PC Configuration:
- Processor: <Brand Model>
- Motherboard: <Brand Model>
- RAM: <Brand Model> (x<Qty>)
- Graphics Card: <Brand Model>
- SSD: <Brand Model> (x<Qty>)
- Power Supply: <Brand Model>
- Cabinet: <Brand Model>
- CPU Cooler: <Brand Model>
[...optional peripherals if selected...]

Compatibility: <Compatible / Warning Acknowledged>
Estimated Power: <Full Load> W (Recommended PSU: <Recommended> W)
Notes: <Customer Remarks or "None">

Please let me know availability and next steps.
```

- **Commercial Privacy Verification:** Template contains **no price, budget, MRP, margin, or total fields**.
- **Character Safety:** All dynamic strings sanitized to strip newlines/injection formatting and URL-encoded via `encodeURIComponent`.

---

## 3. Delivery Honesty & Tracking Rules (`ENQ-03`)

1. **`whatsappOpenedAt` ≠ `deliveredAt`:** Clicking `"Open WhatsApp"` logs `whatsappOpenedAt` and increments `whatsappOpenCount`. BuildMyRig **must never** display `"WhatsApp Delivered"`, `"Message Sent"`, or `"Read by Shop"` based on a `wa.me` link click.
2. **Reliable Delivery Baseline:** Because the enquiry is persisted to PostgreSQL in Step 5 **before** opening WhatsApp, the Shop Owner always receives the complete enquiry in their Shop Dashboard (`SHOP-07`) even if the customer closes WhatsApp without tapping Send or has network interruption.
3. **Future Cloud API Hook (`P2/P3`):** Automated WhatsApp Business Cloud API template notifications (which *do* return Meta webhook `sent`/`delivered`/`read` statuses) are scoped as a **P2/P3** enhancement (`ENQ-04`), distinct from `P0` Click-to-Chat.

---

## 4. Acceptance Criteria Summary

- All 10 pipeline steps execute atomically on enquiry submit; if any validation fails (invalid shop, incompatible part, unavailable part), zero `enquiries` rows are created.
- Generated `wa.me` URL opens valid WhatsApp target (`digits only`, no `+` or spaces in `wa.me/<number>`) with complete, price-free part details.
- Copy-to-clipboard button copies the exact formatted message text for users on desktop/browsers without WhatsApp installed.
- Enquiry appears immediately in the selected Shop Owner's dashboard and Customer's Enquiry History (`CUST-15`), with internal notes hidden from the customer.
