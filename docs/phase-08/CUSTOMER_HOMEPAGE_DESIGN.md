# Phase 08 – Customer Homepage UI/UX Design (`/`)

**Date:** 2026-12-11  
**Scope:** Task 1 — Mobile-first Customer Homepage communicating BuildMyRig's multi-vendor custom PC builder purpose immediately without copying NukePC branding or showing prices.

---

## 1. Mobile-First Homepage Layout Wireframe (`390px`)

```text
+-----------------------------------------------+
| [BMR Logo]   [Choose Shop v]    [Search] [Me] |  <- 56px Sticky Header
+-----------------------------------------------+
| HERO SECTION (Dark Slate #090D16 Band)        |
|  Engineered Compatibility. Local Shop Trust.  |  <- 32px Space Grotesk H1
|  Configure your custom PC part-by-part, check |
|  live compatibility & wattage, and send your  |
|  verified build straight to an approved shop. |
|  [  Start Building Your PC  ] (48px Primary)  |
|  [     Explore Approved Shops    ] (Outline)  |
+-----------------------------------------------+
| QUICK SEARCH & SHOP ENTRY                     |
|  [ Search CPUs, GPUs, or Approved Shops...  ] |
+-----------------------------------------------+
| POPULAR PC BUILD TYPES (Horizontal / 2-Col)   |
|  [Gaming] [Content Creation] [AI & ML] [Office]|
+-----------------------------------------------+
| FEATURED APPROVED SHOPS                       |
|  +-----------------------------------------+  |
|  | [Logo] Apex PC Systems   [Verified]     |  |
|  | Chennai · Local Pickup & Shipping       |  |
|  | 18 Categories · Stock Updated Today     |  |
|  | [ Build with This Shop ]                |  |
|  +-----------------------------------------+  |
|  View All Approved Shops ->                   |
+-----------------------------------------------+
| POPULAR COMPONENT CATEGORIES (18-Cat Link)    |
|  [CPU] [Motherboard] [RAM] [GPU] [SSD] [PSU]  |
|  Explore All 18 Categories ->                 |
+-----------------------------------------------+
| HOW IT WORKS (4 Simple Steps)                 |
|  01 Pick an Approved Shop                     |
|  02 Choose Compatible Parts (+ PSU Check)     |
|  03 Save & Review Build (Profile Autofill)    |
|  04 Submit Enquiry & Chat on WhatsApp         |
+-----------------------------------------------+
| EDUCATIONAL GUIDES                            |
|  - How Compatibility Checking Works           |
|  - Choosing the Right PSU Wattage             |
+-----------------------------------------------+
| FOOTER (#0F172A Slate)                        |
|  BuildMyRig · Platform · Support · Legal      |
+-----------------------------------------------+
| [Shops]   [Builder]   [My Builds] [Enquiries] |  <- 64px Bottom Dock
+-----------------------------------------------+
```

---

## 2. Section-by-Section Functional & UX Specification (`Task 1`)

1. **Header & Branding:** Clean BuildMyRig modular rig logo, active Shop pill, `44×44px` Search button, and `44×44px` Account/Login button.
2. **Hero Section (`#090D16` Dark Band):** Single `<h1>` (`32px` mobile / `48px` desktop `Space Grotesk`), 2-sentence explanation of BuildMyRig's multi-shop custom builder + compatibility mission, primary `"Start Building Your PC"` CTA (`/builder`) and secondary `"Explore Approved Shops"` CTA (`/shops`). *(No fake founder cutout or `Priority - Rs.299` paywall.)*
3. **Search & Shop Discovery Entry:** Prominent search input opening instant Search Sheet (filtered across Shops and 18 Component Categories), plus city quick-filter pills.
4. **Popular PC Build Types (`6` Purpose Cards):** `Gaming & Streaming`, `Video & 3D Creation`, `Engineering & CAD`, `AI & Local LLM`, `Trading & Office`, `Home / Small Server`. Tapping pre-sets the `purpose` tag in `/builder?purpose=<slug>` and guides recommended slot priorities (**zero prices or budget tiers**).
5. **Featured Approved Shops:** Displays `3–4` verified `APPROVED` shops (`ShopCard` with city, fulfillment tags, verified badge, `"Select & Build"` CTA) + `"View All Shops"` link (`/shops`).
6. **Popular Component Categories:** Quick-access tiles for high-frequency categories (`Processor`, `Graphics Card`, `Motherboard`, `RAM`, `SSD`, `Power Supply`, `Cabinet`, `Monitor`) + `"Browse All 18 Categories"` (`/components`).
7. **How It Works (`01`–`04`):** Concise visual stepper explaining Shop Selection → Live Compatibility & PSU Check → Enquiry Snapshot → Direct WhatsApp Chat with Shop.
8. **Educational Sections:** Two expandable/readable explainer cards (*"Why Compatibility & Clearances Matter"* and *"Understanding PSU Headroom & Wattage"*) linking directly to `/builder` so non-technical buyers build confidence.
9. **Footer:** Clean `BuildMyRig` summary, Platform links (`Shops`, `PC Builder`, `Components`, `Shop Owner Portal /shop/apply`), Support/Legal links (`/privacy`, `/terms`, `/disclaimer`), and **zero** empty legal shells.

---

## 3. Desktop Enhancement (`>= 1024px`)

- Hero expands to a `2`-column split (`Headline + CTAs` left, clean SVG/abstract modular hardware schematic graphic right).
- Featured Shops and Build Types expand to `3`-column and `6`-column grids inside `max-w-7xl`; mobile bottom dock hides cleanly.
