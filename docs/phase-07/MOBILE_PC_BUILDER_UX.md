# Phase 07 – Mobile PC Builder & Component Selection UX

**Date:** 2026-12-11  
**Scope:** Task 4 (Mobile Component Selection) & Task 7 (Responsive PC Builder).  
**Commercial Privacy:** Zero prices, budgets, totals, or MRP fields appear anywhere in the Builder, Bottom Sheets, or Review screens.

---

## 1. Mobile Builder Screen Layout (`320px–767px`)

```text
+-----------------------------------------------+
| [Logo]  Shop: Apex PC Systems [Change]  [User]|  <- 56px Sticky Top Bar
+-----------------------------------------------+
| Build: "My Gaming Rig" [Edit Name]            |
| [===================================---] 6/8  |  <- Progress + Optional Template Loader
| Compatible  |  Load: 445W  ->  Rec PSU: 650W  |  <- Tappable Compatibility/PSU Summary
+-----------------------------------------------+
| CORE COMPONENTS (Required)                    |
| +-------------------------------------------+ |
| | PROCESSOR                     [In Stock]  | |
| | [img] AMD Ryzen 7 9700X                   | |
| |       AM5 · 8C/16T · 65W TDP              | |
| |       [Replace]               [Remove]    | |  <- >=44px action buttons
| +-------------------------------------------+ |
| | MOTHERBOARD                   [In Stock]  | |
| | [img] MSI B650 Gaming Plus WiFi           | |
| |       AM5 · DDR5 · ATX · 4 RAM Slots      | |
| |       [Replace]               [Remove]    | |
| +-------------------------------------------+ |
| | GRAPHICS CARD                             | |
| | + Select Graphics Card                    | |  <- Empty slot full-width 48px CTA
| +-------------------------------------------+ |
| ... (RAM, SSD, PSU, Cabinet, CPU Cooler) ...  |
| > OPTIONAL & PERIPHERALS (10 Categories)      |  <- Collapsible Accordion (HDD, Fans, Monitor, UPS, OS...)
+-----------------------------------------------+
| [Compatible v]  650W PSU   [Save] [Enquire >] |  <- Sticky Builder Action Bar
+-----------------------------------------------+
| [Shops]   [Builder]   [My Builds] [Enquiries] |  <- 64px Bottom Dock (+ safe-area)
+-----------------------------------------------+
```

---

## 2. Mobile Component Selection Flow (`Task 4` — Zero Mouse Precision Required)

When the customer taps **Select** or **Replace** on any slot (e.g., `Motherboard`), a **Full-Height Bottom Sheet (`88dvh`)** opens:

1. **Sticky Sheet Header:**
   - Category Title (`Select Motherboard`) + Close `×` (`44×44px`).
   - Full-width **Search Input** (`enterkeyhint="search"`, instant clear `×`).
   - Quick Controls Row:
     - **`Compatible Only` Switch** (`ON` by default; turns `OFF` with 1 tap if user wants to inspect all shop parts + see why incompatible parts don't fit).
     - **`Filters`** chip button (opens nested/inline filter chips: `Brand`, `Socket`, `Form Factor`, `In Stock Only`) + **`Sort`** menu (`Recommended`, `Wattage Low→High`, `Name A–Z` — **never price**).
2. **Scrollable Component Card List (`1`-col mobile, `2`-col `sm:`):**
   - Each card displays: `64×64px` thumbnail, Brand + Model name, up to `3` monospace spec badges (`AM5`, `DDR5`, `ATX`), Shop Availability badge (`In Stock` green / `On Order` amber / `Out of Stock` grey), and Compatibility badge (`Compatible` or exact reason e.g., `Requires AM5 socket`).
   - **Card Actions (`>= 44px` height):**
     - **`Details` button / card tap:** Pushes an in-sheet **Technical Specifications Sub-View** (`← Back` button, multi-image swipe carousel, complete category attributes table, warranty text, compatibility breakdown, and full-width `"Select This Component"` CTA).
     - **`Select` / `Selected` button:** Highlights the selected card with a `2px` Primary border + checkmark, saves to the slot, closes the sheet, and updates progress + compatibility + PSU wattage immediately.
3. **Replace & Remove Actions:**
   - **Replace:** Opens the same Bottom Sheet with the current part pinned at top (`"Currently Selected"` badge) so the user can compare specs and pick an alternative cleanly.
   - **Remove:** `44×44px` trash/remove icon (or `-` qty stepper for RAM/SSD/Fans) clears the slot with an immediate `"Removed <Part> — Undo"` 4-second Toast!

---

## 3. Compatibility Feedback, Build Review, Save & Enquiry (`Task 7`)

- **Live Compatibility Feedback:**
  - Tapping the `[Compatible v]` or `[1 Issue !]` pill on the Sticky Builder Bar expands a bottom drawer listing **Blocking Errors** (red, with `"Find Compatible <Slot>"` 1-tap fix link opening the filtered picker) and **Advisory Warnings** (amber, e.g., `"CPU has no iGPU — add a Graphics Card"`).
- **Build Review Screen (`/builder/review` or Step Sheet):**
  - Clean vertical summary of selected Shop, all chosen components by category, Compatibility status (`Pass` / `Warnings acknowledged`), and Calculated PSU Telemetry (`Estimated Full Load W`, `Recommended PSU W`, `12V A`, `EPS / 16-pin`).
  - **Save Configuration (`Save Build`):** Prompted to name build (auto-suggested default e.g., `"Ryzen 7 + RTX 4070 Build"`), saves to `/my-builds`.
  - **Submit Enquiry (`Submit Enquiry`):** Pre-fills Customer Name, Phone, Email, and City from Profile (`CUST-03`), adds optional Remarks, executes atomic `POST /api/v1/enquiries`, and lands on the Confirmation screen with Enquiry ID (`BMR-ENQ-...`) and full-width `"Open WhatsApp to Send"` CTA (`ENQ-01`).

---

## 4. Desktop Responsive Adaptation (`>= 1024px`)

- Expands seamlessly to a **2-column workspace** (`grid-cols-[minmax(0,1fr)_380px]`):
  - **Left Column:** Category quick-jump pills + Core & Optional slot cards (`2`-col spec layout inside wide cards).
  - **Right Sticky Column (`380px`):** Live Compatibility Checklist, Visual PSU Wattage Meter, Selected Shop Card, and `Save Build` / `Submit Enquiry` primary CTAs.
  - Component selector opens as a spacious **Right Slide-Over Sheet (`max-w-2xl`)** or centered Modal (`2`-col component grid) instead of a mobile bottom sheet.
