# Phase 06 – BuildMyRig Typography System

**Date:** 2026-12-11  
**Performance Rule:** Load **at most 3 self-hosted WOFF2 font families** via `next/font/google` (`display: "swap"`), completely eliminating NukePC's `18` legacy `.ttf` preload bottleneck (`~674 KB`) and proprietary `Fractul` / `Neue Haas` licenses.

---

## 1. Selected Font Families (SIL Open Font License)

| Role | Font Family | Weights Loaded | Purpose |
| :--- | :--- | :--- | :--- |
| **Primary UI & Body (`--font-sans`)** | **`Inter`** | `400`, `500`, `600`, `700` | Exceptional small-screen legibility (`360px–430px` mobile), crisp optical metrics, clean forms, buttons, tables, and body prose. |
| **Heading / Display (`--font-display`)** | **`Space Grotesk`** | `500`, `600`, `700` | Modern engineered geometric personality for hero headlines, section titles, and shop/dashboard headers. |
| **Technical Specs & Telemetry (`--font-mono`)** | **`JetBrains Mono`** | `400`, `500`, `600` | Monospace clarity for Enquiry IDs (`BMR-ENQ-...`), SKUs, socket codes (`LGA1851`), clock speeds, dimensions (`325mm`), and PSU wattage telemetry (`tabular-nums`). |

---

## 2. Complete Responsive Typography Scale

| Token | Element / Usage | Mobile (`< 640px`) Size / LH | Desktop (`>= 1024px`) Size / LH | Weight | Tracking | Font Family |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `type-display-xl` | Landing / Hero `<h1>` | `32px` (`2rem`) / `1.12` | `48px` (`3rem`) / `1.08` | `700` | `-0.03em` | `Space Grotesk` |
| `type-h1` | Page `<h1>` (Builder, Shops, Dashboards) | `24px` (`1.5rem`) / `1.20` | `32px` (`2rem`) / `1.15` | `700` | `-0.025em` | `Space Grotesk` |
| `type-h2` | Section & Drawer Titles (`<h2>`) | `20px` (`1.25rem`) / `1.25` | `24px` (`1.5rem`) / `1.25` | `600` | `-0.02em` | `Space Grotesk` |
| `type-h3` | Card Titles, Subsections (`<h3>`) | `17px` (`1.0625rem`) / `1.35` | `18px` (`1.125rem`) / `1.35` | `600` | `-0.01em` | `Inter` |
| `type-body-lg` | Lead descriptions, intro prose | `16px` (`1rem`) / `1.50` | `17px` (`1.0625rem`) / `1.55` | `400` | `0` | `Inter` |
| `type-body` | Default body, enquiry remarks, table text | `15px` (`0.9375rem`) / `1.50` | `15px` (`0.9375rem`) / `1.50` | `400` | `0` | `Inter` |
| `type-body-sm` | Secondary metadata, helper text, mobile card subtext | `14px` (`0.875rem`) / `1.45` | `14px` (`0.875rem`) / `1.45` | `400` | `0` | `Inter` |
| `type-label` | Form `<label>`, nav links, tabs | `14px` (`0.875rem`) / `1.30` | `14px` (`0.875rem`) / `1.30` | `500` | `0` | `Inter` |
| `type-button` | Primary/Secondary/Ghost buttons | `15px` (`sm: 14px`) / `1.00` | `14px` (`lg: 15px`) / `1.00` | `600` | `0.005em` | `Inter` |
| `type-caption` | Eyebrows, badges, timestamps, dock labels | `12px` (`0.75rem`) / `1.30` | `12px` (`0.75rem`) / `1.30` | `500` | `0.02em` | `Inter` |
| `type-eyebrow` | Uppercase category tags (`PROCESSOR`, `MOTHERBOARD`) | `11px` (`0.6875rem`) / `1.20` | `11px` (`0.6875rem`) / `1.20` | `600` | `0.08em` | `Inter` |
| `type-num` | Wattage (`650 W`), counts, metrics | Inherit size / `1.20` | Inherit size / `1.20` | `600` | `0` | `Inter` (`tabular-nums`) |
| `type-spec` | Technical codes (`AM5`, `DDR5-6000`, `ENQ-...`, SKU) | `12px`–`13px` / `1.35` | `12px`–`13px` / `1.35` | `500` | `0` | `JetBrains Mono` (`tabular-nums`) |

---

## 3. Mobile Readability & Accessibility Rules

1. **Minimum Input Size `16px` on Mobile (`< 640px`):** All `<input>`, `<select>`, and `<textarea>` elements use `16px` (`1rem`) on mobile viewports to prevent iOS Safari automatic viewport zoom on focus.
2. **Never Go Below `11px`:** Even compact mobile bottom-dock labels and eyebrow chips stay `>= 11px–12px` (never NukePC's `8px` `mnav-dock` label).
3. **Line Length & Wrapping:** Prose containers cap at `max-w-[65ch]`; display headings use `text-wrap: balance` without forced `<br>` breaks; SKU/spec tags use `truncate` or clean chip wrapping (`flex-wrap`) so `360px` screens never overflow horizontally.
4. **Single `<h1>` Per Page:** Every route emits exactly one semantic `<h1>` (remediating NukePC's `4` `<h1>`s on `/` and `0` `<h1>`s on product PDPs).
