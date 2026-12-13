# Phase 07 – Mobile Navigation System (All 3 Roles)

**Date:** 2026-12-11  
**Scope:** Task 3 — One-handed mobile navigation for Customer, Shop Owner, and Super Admin, completely eliminating NukePC's `640–1099px` tablet dead zone (`DEF-01`).

---

## 1. Navigation Architecture Across Breakpoints

```mermaid
flowchart LR
    subgraph Mobile["Mobile (< 768px): One-Handed Thumb Zone"]
        MTop["Top Bar (56px): Logo + Role Context Pill + 44px Account/Menu"]
        MDock["Bottom Dock (64px + safe-area): 4 Primary Destinations"]
    end

    subgraph Tablet["Tablet (768px - 1023px): Zero Dead Zone"]
        TTop["Top Bar (60px): 44px Drawer Button + Logo + Context + Account"]
        TDrawer["Slide-Out Drawer (280px): Full Navigation Tree"]
    end

    subgraph Desktop["Desktop (>= 1024px)"]
        DCust["Customer: 64px Top Nav Bar (Shops, Builder, Components, Builds, Enquiries)"]
        DOps["Shop & Admin: 60px Top Bar + 240px Persistent Left Sidebar"]
    end
```

---

## 2. Role-by-Role Mobile Navigation Specification

### 2.1 Customer Navigation (`(customer)`)
- **Top Bar (`56px` sticky):**
  - **Left:** Compact `BuildMyRig` icon + wordmark (`/`).
  - **Center/Right:** **Active Shop Selector Pill** (`"Apex PCs ▾"` or `"Pick Shop"`, `min-h-[40px]` inside `44px` tap target, opens Shop Switcher Sheet) + **Search Icon (`44×44px`)** (navigates/opens global Component Search sheet) + **Account / Login (`44×44px`)**.
- **Fixed Bottom Dock (`< 768px`, `64px` + `env(safe-area-inset-bottom)`):**
  `4` evenly spaced `>= 44×48px` destinations with `16px` icon + `11px`–`12px` concise label:
  1. **`Shops`** (`/shops`) — Shop discovery & selection
  2. **`Builder`** (`/builder`) — Custom PC Builder (highlighted primary center/active state)
  3. **`My Builds`** (`/my-builds`) — Saved & editable builds
  4. **`Enquiries`** (`/my-enquiries`) — Submitted enquiry history & WhatsApp links
  *(Profile `/account` sits cleanly in the Top Bar Account button and inside `/my-builds` / Drawer so the bottom dock stays uncluttered at 4 clear items.)*
- **Tablet (`768px–1023px`):** Bottom dock hides (`md:hidden`); top-left **`44×44px` Menu Drawer** button opens all 5 Customer destinations (`Home`, `Shops`, `PC Builder`, `Components`, `My Builds`, `My Enquiries`, `Account`) + Legal links.

### 2.2 Shop Owner Navigation (`(shop)`)
- **Compact Mobile Top Bar (`56px` sticky):**
  - **Left:** `44×44px` Drawer Menu + Shop Name & Status Badge (`Approved` green dot / `Pending`).
  - **Right:** **Enquiry Notification Bell (`44×44px`)** with unread count badge (opens recent `NEW` enquiries sheet) + Shop Profile/Account avatar (`44×44px`).
- **Shop Owner Bottom Dock (`< 768px`, `64px` + safe-area):**
  1. **`Dashboard`** (`/shop/dashboard`) — Today's summary & follow-up alerts
  2. **`Enquiries`** (`/shop/enquiries`) — Enquiry Inbox (with unread badge count)
  3. **`Inventory`** (`/shop/inventory`) — Quick stock availability toggles
  4. **`More`** / **`Customers`** (`/shop/customers`, `/shop/reports`, `/shop/profile`) — Opens Shop Drawer or switches to Reports/Profile
- **Desktop (`>= 1024px`):** Persistent `240px` left sidebar listing `Dashboard`, `Enquiries`, `Inventory`, `Customers`, `Reports`, `Shop Profile`, `Staff (P2)`.

### 2.3 Super Admin Navigation (`(admin)`)
- **Responsive Mobile/Tablet Header (`56px`):**
  - **Left:** **`44×44px` Hamburger Drawer Trigger** + `"Admin"` badge + current page title.
  - **Right:** Quick Queue Counter badge (`Pending Shops`) + Admin MFA/Account Menu (`44×44px`).
- **Sidebar-to-Drawer Transformation (`< 1024px`):**
  - On mobile and tablet (`320px–1023px`), the `240px` Admin sidebar transforms into a smooth left Slide-Out Drawer (`280px`) organized cleanly into 3 groups:
    1. *Operations:* `Overview` (`/admin/dashboard`), `Shops & Approvals` (`/admin/shops`), `Enquiries` (`/admin/enquiries`)
    2. *Catalogue & Users:* `Categories` (`/admin/categories`), `Components` (`/admin/components`), `Users` (`/admin/users`)
    3. *Governance:* `Analytics` (`/admin/analytics`), `Audit Logs` (`/admin/audit-logs`), `Settings` (`/admin/settings`)
- **Mobile Admin Actions & Data Views:**
  - On `< 768px`, Shop Approval rows stack as compact cards with full-width `44px` `"Inspect & Review"` buttons; approving/rejecting opens a mobile Bottom Sheet with document preview links and confirmation input.
  - Wide tables (`Audit Logs`, `Component Matrix`) convert to stacked summary cards by default on mobile with a `"Table View"` horizontal-scroll toggle when needed.
