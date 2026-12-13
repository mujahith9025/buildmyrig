# Phase 09 – Shop Owner Dashboard Information Architecture

**Document Version:** 1.0 (Phase 09 UI/UX Design Specification)  
**Date:** 2026-12-11  
**Target Role:** `SHOP_OWNER` (and future `shop_members` `OWNER | MANAGER | STAFF`)  
**Isolation Mandate:** Every screen, query, action, and report is strictly bound to `authShopId` derived server-side from the authenticated user's approved shop—never exposing another shop's enquiries, customers, inventory, notes, or business data.

---

## 1. Shop Owner Portal Sitemap & Navigation Tree

```mermaid
flowchart TD
    Auth["/shop/login & /shop/apply (Auth & Onboarding)"] --> Gate{"approval_status?"}
    Gate -->|"PENDING / REJECTED / SUSPENDED"| Pending["/shop/pending (Status, Reason, Resubmit)"]
    Gate -->|"APPROVED"| Dash["/shop/dashboard (Overview & Quick Actions)"]

    Dash --> Enquiries["/shop/enquiries (Enquiry Inbox & 8-Status Filter)"]
    Enquiries --> EnqDetail["/shop/enquiries/[id] (Snapshot, Status, Notes, WhatsApp)"]

    Dash --> Inventory["/shop/inventory (Master Catalogue <-> Shop Stock)"]
    Inventory --> InvDetail["Component Technical Drawer & Private Cost Panel"]

    Dash --> Customers["/shop/customers (Shop-Authorized Customers Only)"]
    Customers --> CustDetail["/shop/customers/[id] (Contact, Shop Enquiries, Builds, Notes)"]

    Dash --> Reports["/shop/reports (Shop Analytics & CSV Export)"]
    Dash --> Profile["/shop/profile (Branding, WhatsApp, Hours, Live Preview)"]
    Dash --> Settings["/shop/settings (Account, Notifications, Staff P2, Logout)"]
```

---

## 2. Navigation Patterns Across Devices

- **Mobile (`< 768px`):**
  - **Sticky `56px` Top Bar:** `44×44px` Menu Drawer trigger + Shop Name & `Approved` green status dot + Enquiry Notification Bell (`44×44px`, unread badge) + Profile avatar.
  - **Fixed `64px` Bottom Dock (`+ env(safe-area-inset-bottom)`):**
    1. `Dashboard` (`/shop/dashboard`)
    2. `Enquiries` (`/shop/enquiries`, with unread `NEW` pill)
    3. `Inventory` (`/shop/inventory`)
    4. `Customers` (`/shop/customers`)
  - **Slide-Out Drawer (`44×44px` trigger):** Hosts secondary links (`Reports & Analytics`, `Shop Profile`, `Settings`, `Sign Out`).
- **Tablet (`768px–1023px`):** Top bar + `280px` Slide-Out Drawer containing all 7 operational sections (`Dashboard`, `Enquiries`, `Inventory`, `Customers`, `Reports`, `Shop Profile`, `Settings`).
- **Desktop (`>= 1024px`):** Persistent `240px` left sidebar + `60px` top utility bar (Shop Status Pill, Quick Search, Notification Popover, Account Menu).

---

## 3. Approval-State Access Boundaries

| `approval_status` | Accessible Routes | Blocked Routes (`Redirect → /shop/pending` / API `403`) |
| :--- | :--- | :--- |
| **`PENDING_APPROVAL`** | `/shop/pending`, `/shop/settings` (Account/Logout) | `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, `/shop/reports`, `/shop/profile` |
| **`REJECTED`** | `/shop/pending` (view `rejection_reason` + edit/resubmit application), Logout | All operational routes |
| **`SUSPENDED`** | `/shop/pending` (view `suspension_reason` + support contact), Logout | All operational mutations & customer-facing visibility |
| **`APPROVED`** | Full Shop Owner Dashboard (`/shop/*`) scoped to `ownShop.id` | `/admin/*`, other shops' IDs (`404`), `/builder` customer submission as shop |
