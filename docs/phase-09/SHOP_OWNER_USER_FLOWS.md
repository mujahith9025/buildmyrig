# Phase 09 – Shop Owner User Flows

**Date:** 2026-12-11  
**Scope:** End-to-end onboarding, daily inventory maintenance, and enquiry-to-fulfillment workflows.

---

## 1. Onboarding & Approval Flow (`Task 1`)

```mermaid
flowchart TD
    Start["/shop/apply (Open Request or ?invite=token)"] --> Creds["Create Account / Sign In"]
    Creds --> Form["Submit Shop Name, Address, E.164 WhatsApp, Business Docs"]
    Form --> Pending["/shop/pending (PENDING_APPROVAL)"]
    Pending --> AdminRev{"Super Admin Review"}
    AdminRev -->|"Rejected"| Rej["/shop/pending shows rejection_reason + Edit & Resubmit"]
    Rej --> Form
    AdminRev -->|"Approved"| Active["Account & Shop Activated -> /shop/dashboard Unlocked"]
    Active --> Setup["Verify Profile Preview & Enable Initial Component Stock"]
```

---

## 2. Daily Enquiry Management & WhatsApp Contact Flow (`Task 6, 7, 8`)

```mermaid
flowchart LR
    NewEnq["Customer Submits Build -> Appears in /shop/enquiries (NEW)"] --> Open["Shop Owner Opens /shop/enquiries/[id]"]
    Open --> AutoView["Status Logged: NEW -> VIEWED (or kept NEW until manual action)"]
    Open --> Inspect["Review Customer Contact + Compatibility + PSU + Component Snapshot"]
    Inspect --> Contact{"Contact Customer?"}
    Contact -->|"WhatsApp"| WA["Tap 'Contact on WhatsApp' -> Opens wa.me/<customer_phone>"]
    Contact -->|"Phone"| Call["Tap 'Call Customer' -> tel:<customer_phone>"]
    WA & Call --> UpdateStatus["Update Status: Contacted -> Under Discussion -> Quotation Shared -> Confirmed -> Completed"]
    UpdateStatus --> Notes["Save Private Internal Note & Next Follow-Up Reminder"]
```

---

## 3. Inventory Synchronization Flow (`Task 4`)

1. Shop Owner opens `/shop/inventory` → filters by category (e.g., `Graphics Card`) or searches `"RTX 4070"`.
2. Master catalogue displays canonical hardware specs (`SKU`, `VRAM`, `Length`, `TDP`).
3. Shop Owner toggles **`Active in Shop`** (`is_enabled`) and sets stock status (`In Stock`, `On Order`, `Out of Stock`) + optional lead-time note (e.g., `"24h dispatch"`) or optional private cost (`UD-04`).
4. Changes persist immediately (`PATCH /api/v1/shop/inventory/:componentId`) with `"Updated just now"` timestamp, immediately updating customer availability on `/builder` and `/shops/[slug]`.
