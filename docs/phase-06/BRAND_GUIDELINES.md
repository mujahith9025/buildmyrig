# Phase 06 – BuildMyRig Brand Guidelines & Role Design Directions

**Date:** 2026-12-11  
**Scope:** Brand governance, logo usage rules, and **Task 6: Three Role-Specific Design Directions** unified under one BuildMyRig identity.

---

## 1. Logo Usage & Asset Governance Rules

1. **Clear Space:** Minimum clear space equal to `0.5×` the icon height around all sides of the BuildMyRig lockup.
2. **Minimum Sizes:** Horizontal lockup min width `120px`; standalone icon mark min size `20px` (UI) / `16px` (favicon).
3. **Forbidden Alterations:** Never stretch/skew the mark, apply neon drop shadows, swap brand colors for arbitrary gradients, or place dark wordmark on dark backgrounds.
4. **Original Assets Only:** All hero visuals, category illustrations, shop placeholders, and 3D assets must be original or permissively licensed (`MIT` `lucide-react` icons, `SIL OFL` Google Fonts). Never reuse NukePC photography, logos, or `nukepc-build-v2.glb`.

---

## 2. Unified Brand Across Three Role-Specific Design Directions (`Task 6`)

All three interfaces share **one token system** (`COLOR_SYSTEM.md`, `TYPOGRAPHY_SYSTEM.md`, `DESIGN_TOKENS.md`) while tuning **layout density, surface polarity, and information hierarchy** to each role's real workflow:

### 2.1 Customer Application ("Guided Hardware Co-Pilot")
- **Design Mode:** Simple, accessible, engaging, **95%-mobile optimized**.
- **Surface Polarity:** Clean light default (`#F8FAFC` canvas, `#FFFFFF` cards) with optional dark theme support (or dark hero accent band `#090D16`), keeping component photos and compatibility badges crystal clear outdoors on mobile phones.
- **Visual Hierarchy:**
  - **Primary Focus:** Active Shop pill + vertical PC slot cards (`Processor`, `Motherboard`, `RAM`, `GPU`, etc.) + bottom sticky Compatibility & Wattage bar.
  - **Spacing:** Generous mobile tap breathing room (`16px` card padding, `12px`–`16px` vertical gaps, `>= 44×44px` controls).
  - **Commercial Privacy Visual Rule:** Zero price tags, currency icons, or cost labels anywhere. Uses **Availability** (`In Stock`, `On Order`) and **Compatibility** (`Compatible`, `Warning`) chips as primary visual anchors.

### 2.2 Shop Owner Dashboard ("Retail Operations Workspace")
- **Design Mode:** Professional, business-focused, optimized for daily shop operations on both mobile phones and shop counter desktops.
- **Surface Polarity:** Crisp light operational canvas (`#F8FAFC` bg, `#FFFFFF` panels) with dark-mode toggle support (`next-themes`) for long counter hours.
- **Visual Hierarchy:**
  - **Primary Focus:** Actionable **Enquiry Inbox** status tabs (`New`, `Viewed`, `Contacted`, `Quoted Offline`, `Won`), overdue follow-up badges, one-tap Call / WhatsApp reply buttons, and rapid stock-status toggles (`IN_STOCK` / `ON_ORDER` / `OUT_OF_STOCK`).
  - **Spacing:** Balanced operational density (`12px–16px` table/card padding), responsive card-on-mobile / table-on-desktop enquiry rows.
  - **Shop-Private Visual Framing:** Private cost/margin fields (`UD-04`) and internal notes are visually badged with a subtle lock icon (`Private to Shop`) so staff never confuse internal numbers with customer-visible details.

### 2.3 Super Admin Console ("Platform Governance & Telemetry")
- **Design Mode:** Structured, information-dense, optimized for desktop/tablet moderation and audit oversight (responsive fallback on mobile).
- **Surface Polarity:** High-contrast structured workspace (`#F8FAFC` light / `#090D16` dark) with crisp `1px` data dividers, monospace IDs/timestamps (`JetBrains Mono`), and unmistakable status badges (`PENDING_APPROVAL`, `APPROVED`, `SUSPENDED`).
- **Visual Hierarchy:**
  - **Primary Focus:** Top KPI summary strip → Left persistent navigation sidebar (`Overview`, `Shops`, `Users`, `Catalogue`, `Enquiries`, `Analytics`, `Audit Logs`, `Settings`) → High-density filterable data tables & side-drawer inspection sheets (verification docs, audit diffs).
  - **Safety Framing:** Destructive/governance actions (`Suspend Shop`, `Change Role`) use deliberate secondary/danger styling and mandatory confirmation dialogs.

---

## 3. Role Comparison Summary

| Dimension | Customer App | Shop Owner Dashboard | Super Admin Console |
| :--- | :--- | :--- | :--- |
| **Primary Device** | Mobile (`360px–430px`, ~95%) | Mobile + Shop Desktop | Desktop / Tablet (`>= 1024px` primary) |
| **Navigation** | Top Shop Bar + Fixed Bottom Dock | Top Bar + Responsive Drawer / Sidebar | Persistent Left Sidebar + Breadcrumbs |
| **Density** | Spacious / Single-column (`16px`–`24px`) | Moderate / Dual card-table (`12px`–`16px`) | Dense / Multi-column tables (`8px`–`12px`) |
| **Primary Accent Usage** | `"Select Shop"`, `"Add Part"`, `"Submit Enquiry"` | `"Update Status"`, `"Save Inventory"`, `"Reply WhatsApp"` | `"Approve Shop"`, `"Publish Component"`, `"Export CSV"` |
