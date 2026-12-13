# Phase 06 – BuildMyRig Brand Identity

**Document Version:** 1.0 (Phase 06 Design Specification)  
**Date:** 2026-12-11  
**Project:** BuildMyRig — Mobile-First Multi-Vendor Custom PC Builder Platform  
**Originality Guarantee:** 100% original BuildMyRig identity — zero NukePC logos, colors, copy, or proprietary imagery copied.

---

## 1. Brand Positioning & Strategic Thesis

- **Positioning Statement:** For PC enthusiasts, creators, gamers, professionals, and retail computer shops across mobile-first markets, **BuildMyRig** is the trusted multi-vendor PC configuration platform that turns complex hardware compatibility and wattage planning into a fast, verified build blueprint routed directly to approved local and regional computer shops—without marketplace price wars or hidden compatibility surprises.
- **Core Brand Promise:** *"Engineered Compatibility. Local Shop Trust. Zero Guesswork."*
- **What BuildMyRig Communicates:**
  1. **PC Building & Hardware Technology:** Structured slot architecture, exact technical specifications, and real-time wattage/clearance verification.
  2. **Customization:** Every rig tailored part-by-part to workload and chosen shop stock.
  3. **Reliability & Technical Confidence:** Deterministic compatibility guards (`Socket`, `DDR`, `Clearance`, `PSU Headroom`) prevent costly mismatches before enquiry.
  4. **Professional Computer Retail:** Connects buyers directly with Admin-vetted retail shops via structured enquiry snapshots and WhatsApp Click-to-Chat.
  5. **Modern Digital Experience:** App-like single-hand mobile flows (`~95%` mobile traffic) paired with disciplined desktop dashboards for shops and admins.

---

## 2. Brand Personality & Attributes

| Attribute | Meaning in Product & UI | Anti-Pattern (What We Avoid) |
| :--- | :--- | :--- |
| **Precise** | Exact specs (`AM5`, `6000 MT/s`, `325mm`, `750W 80+ Gold`), `tabular-nums`, crisp `1px` hairlines. | Vague marketing fluff or unverified estimates. |
| **Approachable** | Plain-English compatibility explanations (*"Needs a GPU for display"*), step-by-step mobile sheets. | Intimidating jargon walls without guidance. |
| **Trustworthy** | Verified Shop badges, immutable enquiry snapshots, honest WhatsApp status, WCAG AA contrast. | Dark-pattern urgency timers, hidden fees, or fake stock badges. |
| **Engineered** | Clean modular grid geometry (`4px` base unit), Cobalt + Slate + Signal Teal technical palette. | Generic neon-purple gaming tropes or cluttered RGB gradients. |

---

## 3. Brand Voice & Messaging Framework

- **Tone Dimensions:** Clear, knowledgeable, concise, respectful, action-oriented.
- **Role-Adaptive Tone:**
  - **Customer App:** Helpful hardware co-pilot (*"Pick a shop to check real part availability"*, *"Compatible with your Ryzen 7 9700X build"*, *"Opens WhatsApp — tap Send to message Apex Systems"*).
  - **Shop Owner Dashboard:** Crisp retail operations (*"3 new enquiries awaiting review"*, *"Toggle stock availability"*).
  - **Super Admin Console:** Authoritative governance (*"Approve shop verification"*, *"Immutable audit record"*).
- **Copy Rules (Strict Price Privacy):** Customer copy never mentions prices, discounts, `MRP`, `₹`, budgets, or quotes—focusing instead on *availability*, *compatibility*, *wattage*, *performance tier*, and *shop connection*.

---

## 4. Visual Direction & Original Logo / Icon / Favicon Concept

### 4.1 Visual Direction ("Precision Modular Chassis")
- **Primary Aesthetic:** High-clarity **Light-first Workspace** (`#F8FAFC` / `#FFFFFF`) with **Precision Dark Showcase/Builder Mode** (`#090D16` / `#111827`), anchored by **Cobalt Volt (`#1D4ED8` / `#60A5FA`)**, **Slate Steel (`#0F172A`)**, and **Signal Teal (`#0F766E` / `#2DD4BF`)**.
- **Shape Language:** Crisp `8px` (`--radius-md`) and `12px` (`--radius-lg`) structural corners with subtle hardware-chassis inspired `1px` hairline borders (`#CBD5E1` light / `#1E293B` dark) rather than heavy drop shadows or NukePC's `30°` chamfer cutouts.

### 4.2 Logo Concept ("The Modular Rig Mark")
- **Concept:** A clean geometric **2×2 modular PC chassis grid** inside a crisp beveled square frame: three solid precision blocks (`CPU`, `Board`, `GPU`) plus one highlighted **Signal Teal/Cobalt active corner block** representing the modular custom slot locking into place, paired with bold geometric wordmark **`BuildMyRig`** (`Space Grotesk` `700`, tight `-0.03em` tracking).
- **Why It Works:** Scales cleanly down to `16×16px` favicon and `36×36px` mobile header without losing legibility, communicates both *modular hardware assembly* and *multi-vendor shop grid*.

### 4.3 Logo Variations, Icon & Favicon Direction
1. **Primary Horizontal Lockup:** `[Modular Rig Icon] + BuildMyRig` (for desktop headers, PDFs, auth screens).
2. **Compact Mobile Header Lockup:** `[Modular Rig Icon] + BuildMyRig` (`24px` icon + `18px` wordmark) or icon-only mark on ultra-narrow toolbars.
3. **Color Variants:**
   - **Light Surfaces:** Cobalt (`#1D4ED8`) + Slate Ink (`#0F172A`) mark with Slate wordmark.
   - **Dark Surfaces:** Electric Sky (`#60A5FA`) + Crisp White (`#F8FAFC`) mark with White wordmark.
   - **Monochrome:** Pure Slate `#0F172A` or `#FFFFFF` for legal/print/watermarks.
4. **App Icon & Favicon Direction:**
   - Rounded square (`22%` corner radius) dark slate `#0F172A` or `#1D4ED8` tile with high-contrast white + Signal Teal (`#2DD4BF`) modular rig mark.
   - Deliverables (to be authored as original SVGs in implementation): `favicon.ico` (`16/32px`), `icon.svg` (vector), `apple-touch-icon.png` (`180×180`), and PWA icons (`192×192`, `512×512` maskable).
