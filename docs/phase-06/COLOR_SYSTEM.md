# Phase 06 – BuildMyRig Color System (Light & Dark Themes)

**Date:** 2026-12-11  
**Accessibility Standard:** **WCAG 2.1 AA Verified** (`>= 4.5:1` for normal text, `>= 3.0:1` for large text, icons, and interactive UI borders). Every ratio below was mathematically verified via relative luminance calculation.

---

## 1. Brand & Semantic Color Purpose

| # | Color Role | Light Token | Light Hex | Dark Token | Dark Hex | Strategic Purpose |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Primary** | `--color-primary` | `#1D4ED8` *(hover `#1E40AF`)* | `--color-primary` | `#60A5FA` *(hover `#93C5FD`)* | Precision Cobalt: primary CTAs (`Build PC`, `Save`, `Submit Enquiry`), active tab indicators, focus rings. Projects engineering trust and avoids NukePC's failing `3.25:1` orange. |
| **2** | **Secondary** | `--color-secondary` | `#E2E8F0` *(text `#0F172A`)* | `--color-secondary` | `#1E293B` *(text `#F8FAFC`)* | Slate Steel: secondary buttons (`Replace`, `Filter`, `Cancel`), segmented controls, neutral chips. |
| **3** | **Accent** | `--color-accent` | `#0F766E` *(hover `#115E59`)* | `--color-accent` | `#2DD4BF` *(hover `#5EEAD4`)* | Signal Teal: verified shop badges, PSU wattage gauge highlights, active compatibility progress markers. |
| **4** | **Background** | `--color-bg` | `#F8FAFC` | `--color-bg` | `#090D16` | Primary page canvas (`Cool Slate` light for glare-free outdoor mobile reading; `Deep Obsidian Slate` dark for studio/counter ergonomics). |
| **5** | **Surface** | `--color-surface` / `-elevated` | `#FFFFFF` / `#F1F5F9` | `--color-surface` / `-elevated` | `#111827` / `#1E293B` | Cards, bottom sheets, modals, drawers, sticky header/dock, and table headers. |
| **6** | **Text** | `--color-text-primary` / `-secondary` / `-muted` | `#0F172A` / `#334155` / `#475569` | `--color-text-primary` / `-secondary` / `-muted` | `#F8FAFC` / `#CBD5E1` / `#94A3B8` | Clear 3-tier typographic hierarchy ensuring specs, labels, and captions stay legible on small mobile screens. |
| **7** | **Border** | `--color-border` / `-strong` | `#CBD5E1` / `#64748B` | `--color-border` / `-strong` | `#1E293B` / `#64748B` | Crisp structural `1px` hairlines (`--color-border`) and `>= 3:1` accessible interactive input outlines (`--color-border-strong`). |
| **8** | **Success** | `--color-success-fg` / `-bg` / `-border` | `#15803D` / `#F0FDF4` / `#86EFAC` | `--color-success-fg` / `-bg` / `-border` | `#4ADE80` / `#052E16` / `#166534` | `Compatible`, `In Stock`, `Approved Shop`, `Enquiry Submitted`. |
| **9** | **Warning** | `--color-warning-fg` / `-bg` / `-border` | `#92400E` / `#FFFBEB` / `#FCD34D` | `--color-warning-fg` / `-bg` / `-border` | `#FBBF24` / `#451A03` / `#92400E` | `Advisory Warning` (e.g., no iGPU, PSU near limit), `On Order`, `Pending Approval`. |
| **10** | **Error** | `--color-error-fg` / `-bg` / `-border` | `#B91C1C` / `#FEF2F2` / `#FCA5A5` | `--color-error-fg` / `-bg` / `-border` | `#FCA5A5` / `#450A0A` / `#991B1B` | `Incompatible` blocking rules, form validation errors, `Out of Stock`, `Suspended`/`Rejected`. |
| **11** | **Information** | `--color-info-fg` / `-bg` / `-border` | `#0369A1` / `#F0F9FF` / `#7DD3FC` | `--color-info-fg` / `-bg` / `-border` | `#38BDF8` / `#082F49` / `#0369A1` | PSU telemetry hints, WhatsApp instruction banners (`"Tap Send in WhatsApp"`), neutral onboarding notes. |
| **12** | **Disabled** | `--color-disabled-bg` / `-fg` / `-border` | `#F1F5F9` / `#64748B` / `#E2E8F0` | `--color-disabled-bg` / `-fg` / `-border` | `#1E293B` / `#64748B` / `#334155` | Inactive buttons, unavailable/greyed-out parts, locked form fields (`cursor-not-allowed`). |

---

## 2. Verified WCAG 2.1 Contrast Audit Table

| Foreground / Background Pair | Light Mode Ratio | Dark Mode Ratio | WCAG Status |
| :--- | :---: | :---: | :---: |
| **Primary CTA (`on-primary` on `primary`)** | `6.70:1` (`#FFF` on `#1D4ED8`) | `7.64:1` (`#090D16` on `#60A5FA`) | **AA + AAA Pass** |
| **Primary CTA Hover** | `8.72:1` (`#FFF` on `#1E40AF`) | `10.78:1` (`#090D16` on `#93C5FD`) | **AA + AAA Pass** |
| **Secondary CTA (`on-secondary` on `secondary`)** | `14.48:1` (`#0F172A` on `#E2E8F0`) | `16.08:1` *(F8FAFC on 1E293B)* | **AA + AAA Pass** |
| **Accent CTA / Badge (`on-accent` on `accent`)** | `5.47:1` (`#FFF` on `#0F766E`) | `10.44:1` (`#090D16` on `#2DD4BF`) | **AA Pass** |
| **Primary Text on Page Background** | `17.06:1` (`#0F172A` on `#F8FAFC`) | `18.57:1` (`#F8FAFC` on `#090D16`) | **AAA Pass** |
| **Primary Text on Card Surface** | `17.85:1` (`#0F172A` on `#FFFFFF`) | `16.96:1` (`#F8FAFC` on `#111827`) | **AAA Pass** |
| **Muted Text on Card Surface** | `7.58:1` (`#475569` on `#FFFFFF`) | `6.92:1` (`#94A3B8` on `#111827`) | **AA + AAA Pass** |
| **Success / Warning / Error / Info Badges** | `4.79` / `6.84` / `5.91` / `5.57:1` | `8.55` / `8.97` / `8.51` / `6.48:1` | **All AA Pass** |
| **Input Border on Card Surface (`>= 3.0:1`)** | `4.76:1` (`#64748B` on `#FFFFFF`) | `3.73:1` (`#64748B` on `#111827`) | **AA UI Pass** |

---

## 3. Channel-Specific Accent Rule (WhatsApp CTA)

- When rendering a dedicated **"Send on WhatsApp"** confirmation button (`ENQ-01`), use `#15803D` background with `#FFFFFF` text (`5.02:1` contrast) + WhatsApp vector mark—never bright `#25D366` with white text (which yields `< 2.0:1` contrast).
