# Phase 08 – Customer User Flows & End-to-End Journeys

**Date:** 2026-12-11  
**Scope:** Primary mobile-first customer journeys from discovery through enquiry and repeat build management.

---

## 1. End-to-End Primary Journey: Shop Discovery → Build → Compatibility → Enquiry → WhatsApp

```mermaid
flowchart TD
    Start["Homepage (/) or /shops"] --> Discover["Search / Filter Approved Shops"]
    Discover --> SelectShop["Select Shop (/shops/[slug] -> 'Select This Shop')"]
    SelectShop --> Builder["Open PC Builder (/builder?shop=slug)"]
    Builder --> PickPurpose["Optional: Name Build & Pick Purpose (Gaming/Creator/AI/Office)"]
    PickPurpose --> PickSlot["Tap Core Slot (e.g. Processor) -> Opens Bottom Sheet"]
    PickSlot --> FilterSearch["Search / Filter Compatible & In-Stock Parts (Zero Prices)"]
    FilterSearch --> InspectOrSelect["Inspect Technical Specs OR Tap 'Select'"]
    InspectOrSelect --> LiveCheck["Instant Compatibility & PSU Wattage Check"]
    LiveCheck -->|"Incompatible / Needs Review / Incomplete"| FixSlot["View Plain-English Issue -> 1-Tap 'Show Compatible Parts'"]
    FixSlot --> PickSlot
    LiveCheck -->|"Compatible & Core Slots Filled"| Review["Review Build (/builder/review)"]
    Review --> AuthCheck{"Logged In?"}
    AuthCheck -->|"No"| Login["/login or /register (Draft Preserved in LocalStorage)"]
    Login --> AutofillEnq
    AuthCheck -->|"Yes"| SaveOrEnq{"Save Only or Enquire?"}
    SaveOrEnq -->|"Save Build"| SavedBuilds["Saved to /my-builds (Editable Anytime)"]
    SaveOrEnq -->|"Submit Enquiry"| AutofillEnq["Enquiry Review: Profile Autofills Name, Phone, Email, City"]
    AutofillEnq --> SubmitRPC["Submit -> Atomic DB Snapshot + Unique BMR-ENQ-... ID"]
    SubmitRPC --> Confirm["Confirmation Screen (/my-enquiries/[id])"]
    Confirm --> WA["Tap 'Open WhatsApp' -> Launches wa.me Link for Manual Send"]
```

---

## 2. Secondary Customer User Flows

### Flow A: Switching Shops Mid-Build
1. Customer has `5` components selected for **Shop A**, taps Active Shop Pill (`"Shop A [Change]"`), selects **Shop B**.
2. Builder re-queries `shop_components` availability for **Shop B**:
   - Parts `IN_STOCK` / `ON_ORDER` at Shop B remain selected seamlessly.
   - Any part `OUT_OF_STOCK` or disabled at Shop B is flagged with a clear amber/red chip (`"Unavailable at Shop B"`) + `"Swap Part"` action so the customer resolves availability before submitting an enquiry.

### Flow B: Editing, Duplicating & Comparing Saved Builds (`Task 8`)
1. Customer opens `/my-builds` → taps a saved build (`/my-builds/[id]`).
2. **Edit Build:** Opens `/builder?buildId=<id>` preserving all parts and shop; saving updates `pc_builds` without altering any past submitted `enquiries`.
3. **Duplicate Build:** Clones `pc_builds` + `pc_build_items` as `"Copy of <Build Name>"` so customer can test an AMD vs. Intel variant or switch shops.
4. **Compare Builds:** Customer selects `2` builds in `/my-builds` → opens `/my-builds/compare` showing slot-by-slot hardware differences (`CPU`, `GPU`, `RAM`, `Est. Wattage`, `Rec. PSU`) — strictly zero prices.

### Flow C: Profile Autofill & Account Recovery (`Task 10`)
1. Customer fills `/account` once (`fullName`, `phone`, `default_city`, `default_state`, `default_pincode`, and optional `customer_addresses`).
2. Every future Enquiry Review screen auto-populates those fields immediately; editing a field for one enquiry does not overwrite the saved profile unless `"Save changes to my profile"` is checked.
