# Phase 08 – Customer Application Information Architecture

**Document Version:** 1.0 (Phase 08 UI/UX Design Specification)  
**Date:** 2026-12-11  
**Target Role:** `CUSTOMER` & Anonymous Visitor (`~95%` Mobile)  
**Brand & Responsive Basis:** Phase 06 (`Cobalt #1D4ED8` + `Slate #0F172A` + `Signal Teal #0F766E`) & Phase 07 (`320px–1440px`, bottom dock + tablet drawer).  
**Mandatory Privacy Rule:** Zero prices, budgets, totals, or quotations appear anywhere in customer IA, navigation, URLs, or screens.

---

## 1. Customer Navigation Hierarchy & Site Map

```mermaid
flowchart TD
    Root["/ (Customer Homepage)"] --> Shops["/shops (Shop Discovery)"]
    Root --> Builder["/builder (Custom PC Builder)"]
    Root --> Components["/components (18-Category Catalogue)"]
    Root --> Legal["/privacy, /terms, /disclaimer"]

    Shops --> ShopDetail["/shops/[slug] (Shop Profile & Availability Overview)"]
    ShopDetail -->|"Select This Shop"| Builder

    Components --> CatPage["/components/category/[slug] (18 Category Pages)"]
    CatPage --> CompDetail["/components/[slug] (Technical Spec Detail)"]
    CompDetail -->|"Select / Replace in Build"| Builder

    Builder --> Review["/builder/review (Build Review & Compatibility Summary)"]
    Review -->|"Save"| MyBuilds["/my-builds (Saved Builds & History)"]
    Review -->|"Submit Enquiry"| Confirm["/my-enquiries/[id] (Confirmation + WhatsApp Click-to-Chat)"]

    MyBuilds --> BuildDetail["/my-builds/[id] (Detail / Edit / Duplicate / Delete)"]
    MyBuilds --> Compare["/my-builds/compare (Side-by-Side Spec Comparison)"]
    BuildDetail -->|"Edit in Builder"| Builder

    Account["/account (Profile & Autofill Settings)"] --> Addresses["/account/addresses"]
    Account --> Settings["/account/settings (Password, Sessions, Logout)"]
    Auth["/login, /register, /forgot-password"] -.->|"Post-Auth Return (prevRoute)"| Builder
```

---

## 2. Primary Mobile & Desktop Navigation Mapping

- **Mobile Top Bar (`< 1024px`, `56px`):**
  1. Brand Mark (`/`).
  2. **Active Shop Context Pill:** Shows `Shop: <Selected Shop>` or `Choose a Shop`; tapping opens the Shop Switcher Sheet (`/shops` quick pick).
  3. **Global Search Trigger (`44×44px`):** Opens unified Search Sheet (search across **Shops** and **18 Component Categories**).
  4. **Account / Login (`44×44px`):** Authenticated → `/account` menu; Guest → `/login`.
- **Mobile Bottom Dock (`< 768px`, `64px` + `env(safe-area-inset-bottom)`):**
  - `Shops` (`/shops`) | `Builder` (`/builder`) | `My Builds` (`/my-builds`) | `Enquiries` (`/my-enquiries`).
- **Tablet Drawer (`768px–1023px`):** `44×44px` Menu button opens Drawer containing all links + Legal pages (zero nav dead zone).
- **Desktop Top Bar (`>= 1024px`, `64px`):** Brand Lockup | Nav Links (`Shops`, `PC Builder`, `Components`, `My Builds`, `Enquiries`) | Active Shop Pill | Global Search | Account Menu.

---

## 3. Global Customer UI States Architecture (`Task 11` Overview)

Every customer route implements consistent, brand-aligned handling for all **8** required UI states:

| State | Visual Pattern & Behavior |
| :--- | :--- |
| **1. Loading** | Aspect-matched `animate-pulse` skeletons (`--color-surface-elevated`) preserving exact card/slot dimensions (`CLS <= 0.05`); `prefers-reduced-motion` renders static neutral fill. |
| **2. Empty** | Centered `48px` Lucide icon + concise heading + 1-line guidance + primary `44px` CTA (`"Browse Approved Shops"`, `"Start Your First Build"`). |
| **3. Error** | Semantic `--color-error-bg/fg/border` banner (`role="alert"`) with plain-English message, sanitized `requestId`, and `"Try Again"` button. |
| **4. Success** | Non-blocking `4s` Toast (`aria-live="polite"`) positioned above bottom dock for quick saves/copies; dedicated Confirmation page with Enquiry ID + WhatsApp card for submissions. |
| **5. Offline / Unavailable** | Top sticky amber/slate connectivity alert (`"You're offline — saved draft preserved locally"`) + `"Retry Connection"` + read-only access to local draft selections. |
| **6. No Search Results** | Search empty state showing the typed query (`No components matched "RTX 9090"`), `"Clear Search"` button, and `"Reset Filters"` quick action. |
| **7. No Available Components** | Shop-specific state (`"No motherboards currently in stock at <Shop Name>"`) offering 1-tap `"Show All Master Specs"` or `"Switch Approved Shop"`. |
| **8. Session Expired** | Non-destructive session banner/redirect to `/login?reason=session_expired&prevRoute=...` while **preserving unsaved `Zustand` / `localStorage` builder selections** so the customer never loses work. |
