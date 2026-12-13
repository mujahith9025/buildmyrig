# Phase 08 – Custom PC Builder, Compatibility & Build History UI/UX

**Date:** 2026-12-11  
**Scope:** Task 6 (Custom PC Builder), Task 7 (All 6 Compatibility States), Task 8 (Build Summary, History & Comparison), and Task 11 (States).  
**Commercial Privacy:** Zero prices, totals, or budget selectors anywhere.

---

## 1. Custom PC Builder (`/builder`, `Task 6`)

- **Top Context Header:**
  1. **Build Name:** Editable inline title (`"Untitled Custom Build"` / `"My Creator Rig"`).
  2. **Selected Shop Card:** Shows active shop (`Apex PC Systems · Chennai`) + `"Change Shop"` button (changing shop re-checks stock for all selected slots immediately). If no shop selected yet, prominent banner prompts `"Select an Approved Shop First"` (with 1-tap quick shop picker).
  3. **PC Purpose Selector:** Horizontal chips (`Gaming`, `Content Creation`, `AI & Local LLM`, `Engineering / CAD`, `Office & Trading`, `General`). Guides plain-English recommendations (e.g., highlights GPU importance for Gaming/AI).
  4. **Build Completion Indicator:** Progress bar + counter (`"5 of 8 Core Components Selected"`).
- **Slot Architecture:**
  - **Core Components (8):** `Processor`, `Motherboard`, `RAM`, `Graphics Card`, `SSD`, `Power Supply`, `Cabinet`, `CPU Cooler`. Empty slots show **Missing Component Indicator** + `48px` `"Add <Category>"` CTA. Filled slots show thumbnail, Brand + Model, `2–3` key spec chips, shop stock status, **Quantity Stepper** (where `allow_multiple = true`: RAM, SSD, HDD, Case Fans, Monitor, Accessories), `Replace` button, and `Remove` button (`44×44px`).
  - **Optional & Peripherals (10):** Collapsible accordion holding `HDD`, `Case Fans`, `Monitor`, `Keyboard`, `Mouse`, `Headset`, `Wi-Fi/Bluetooth`, `UPS`, `Operating System`, `Accessories` (`"3 selected"` summary badge when collapsed).
- **Embedded Live PSU Telemetry Card:** Displays `Estimated Full Load (W)`, `Recommended PSU Tier (W)` (with `+25%` headroom note), `12V Current (A)`, and plain-English connector notes (`"Requires 16-pin GPU power"`).
- **Sticky Action Bar:** Shows Compatibility Pill (see Section 2), `Rec. PSU: XXXW`, **`Save Build`**, and **`Review & Enquire`**.

---

## 2. Six Required Compatibility Visual States (`Task 7`)

**Strict Honesty Rule:** BuildMyRig **never** displays `"Compatible"` if required technical specs are missing, prerequisite components are unselected, or server/rule validation has not completed.

| # | State | Visual Badge & Color Token | When Triggered | Plain-English UI Message & Action |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Compatible** | Green (`--color-success-bg/fg`, `CheckCircle2`) | All selected components pass every applicable rule **and** all required compatibility spec fields are present. | `"All selected components are verified compatible."` (Still notes if optional slots remain empty.) |
| **2** | **Incompatible** | Red (`--color-error-bg/fg`, `XCircle`) | One or more blocking rules fail (e.g., `AM5` CPU + `LGA1700` Motherboard; GPU `340mm` > Case `315mm`). | `"Compatibility issue found: GPU is 25mm too long for selected cabinet."` + **`"Show Compatible Cabinets"`** 1-tap fix button. Blocks enquiry submit until resolved. |
| **3** | **Needs review** | Amber (`--color-warning-bg/fg`, `AlertTriangle`) | Advisory/warning condition (e.g., CPU has no iGPU and no GPU added; PSU covers base load but below `+25%` headroom; UPS VA below load; motherboard already has Wi-Fi). | `"Needs review: This processor has no integrated graphics—add a GPU for display output."` Allows proceed only after explicit acknowledgment checkbox. |
| **4** | **Incomplete specifications** | Amber/Blue (`--color-warning-bg/fg`, `FileWarning`) | A selected component lacks a required technical attribute needed to verify a rule (e.g., `cabinet.maxGpuLengthMm` is `null` in master data). | `"Incomplete specs: Cabinet max GPU clearance is not recorded—physical fit cannot be confirmed automatically."` **Never displays green Compatible.** |
| **5** | **Missing component** | Neutral Slate (`--color-surface-elevated`, `CircleDashed`) | Fewer than the core required slots are filled (e.g., CPU selected, Motherboard/PSU/Cabinet missing). | `"Missing components: Add Motherboard, Power Supply, and Cabinet to complete full compatibility check."` Highlights empty required slots. |
| **6** | **Compatibility not verified** | Info Sky (`--color-info-bg/fg`, `ShieldAlert`) | Initial draft state, offline state, or pending server validation response (`POST /api/v1/builder/validate` in flight or failed). | `"Compatibility not verified yet — check connection or tap Re-verify before submitting enquiry."` |

---

## 3. Build Summary, Saved History & Build Comparison (`Task 8`)

### 3.1 Saved Build List (`/my-builds`)
- Mobile card list of saved builds: `Build Name`, `Selected Shop`, `Purpose` tag, `Slots (8/8)`, `Recommended PSU (W)`, `Compatibility Badge`, `Updated <Date>`.
- Quick actions (`>= 44px`): **`Open / Edit`**, **`Duplicate`**, **`Delete`** (opens confirmation Dialog: *"Delete build? Existing submitted enquiries using this build will keep their saved snapshot."*), and **`Compare Builds`** toggle.

### 3.2 Build Detail Page (`/my-builds/[id]`)
- Shows live component breakdown, live shop stock status check (flags if any part became `OUT_OF_STOCK` since saving), compatibility & PSU report, **`Edit in Builder`**, **`Duplicate`**, **`Delete`**, and **`Submit Enquiry`**.

### 3.3 Build Comparison (`/my-builds/compare`)
- Lets customers pick any `2` saved builds (`Build A` vs `Build B`).
- **Mobile UI:** Slot-by-slot comparison cards (`Processor: Build A Ryzen 7 9700X vs Build B Core Ultra 7 265K`) with `"Show Differences Only"` switch (**zero prices or totals**).
- **Desktop UI:** Side-by-side 2-column specification & wattage comparison table.

### 3.4 Historical Configuration Snapshot Notice
- Clearly distinguishes between **Editable Saved Builds** (`/my-builds/[id]`) and **Locked Historical Snapshots** inside submitted enquiries (`/my-enquiries/[id]`) so customers understand why editing a build later does not alter an enquiry already sent to a shop.
