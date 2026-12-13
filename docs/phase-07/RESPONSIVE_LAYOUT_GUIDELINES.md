# Phase 07 – Responsive Layout, Containers, Forms & Dashboards

**Date:** 2026-12-11  
**Scope:** Task 2 (Containers, Grids, Cards, Sidebars, Dashboards) & Task 6 (Mobile Forms across all flows).

---

## 1. Responsive Containers, Grids, Cards & Sidebars (`Task 2`)

| Element | Mobile (`< 768px`) | Tablet (`768px–1023px`) | Desktop (`>= 1024px`) |
| :--- | :--- | :--- | :--- |
| **Page Container** | `w-full px-4` (`16px` side gutters; `pb-24` for dock, `pb-40` when sticky builder bar active) | `w-full px-6` (`24px` gutters) | `mx-auto max-w-7xl px-6` (`xl`) / `max-w-[1440px]` (`2xl`) |
| **Shop & Catalogue Grid** | `grid-cols-1 gap-3` | `grid-cols-2 gap-4` | `grid-cols-3 gap-5` (`xl` alongside `260px` sticky left filter sidebar) |
| **PC Builder Layout** | Single-column stacked slot list + **Sticky Bottom Telemetry & Action Bar** | Single-column or `2`-col compact summary header + slot list | `grid-cols-[minmax(0,1fr)_380px] gap-6` (Slots left, Sticky Compatibility/PSU/Save/Enquire right) |
| **Filter Sidebar** | Hidden (`hidden`); opens via full-width `"Filters (N)"` button into a **Bottom Sheet** | Hidden (`hidden`); opens via Drawer/Sheet | Persistent sticky `260px` left sidebar (`sticky top-20 max-h-[calc(100vh-96px)] overflow-y-auto`) |
| **Shop & Admin Sidebar** | Hidden (`hidden`); accessible via `44×44px` top-left **Menu Drawer** (+ Shop bottom dock) | Slide-out **Navigation Drawer** (`280px`) | Persistent `240px` left sidebar |
| **Dashboard KPI Strip** | `grid-cols-2 gap-3` (2×2 compact metric tiles) | `grid-cols-2` or `grid-cols-4 gap-4` | `grid-cols-4 gap-4` |
| **Data Tables** | **Card-Stack View:** Each row renders as a clean mobile card (`Enquiry ID`, `Status` badge, `Customer/Shop`, `Time`, tap-to-open). | Horizontal scroll wrapper (`overflow-x-auto`) or Card View | Full multi-column semantic `<table>` with sticky header and action column |

**No Unintended Horizontal Scrolling:** Root `html, body` never hides broken overflow with `overflow-x: hidden` as a crutch—every grid child uses `min-w-0`, images use `max-w-full`, and only explicit horizontal category pill strips (`overflow-x-auto touch-pan-x`) scroll sideways.

---

## 2. Mobile-First Form Architecture (`Task 6`)

Applies to **Login, Registration, Customer Profile, Shop Registration, Enquiry Forms, Search Forms, and Administrative Forms**:

### 2.1 Universal Mobile Form Standards
1. **Prevent Browser Auto-Zoom:** Every `<input>`, `<select>`, and `<textarea>` uses **`font-size: 16px` (`text-base`) on `< 768px`** (can step to `14px`–`15px` on desktop `md:` if desired).
2. **Clear Labels & Order:** Stacked `<label>` **above** the input (`mb-1.5`), never placeholder-only labels. Single-column vertical flow (`gap-4` = `16px`) on mobile (only pair `City` + `Pincode` side-by-side at `>= 640px` if comfortable).
3. **Appropriate Mobile Keyboards (`type`, `inputMode`, `autoComplete`):**
   - Email: `type="email"`, `inputMode="email"`, `autoComplete="email"`, `autoCapitalize="none"`
   - Phone / WhatsApp: `type="tel"`, `inputMode="tel"`, `autoComplete="tel"`
   - Pincode / OTP / Numeric specs (Watts, mm): `inputMode="numeric"` (with `autoComplete="one-time-code"` for OTP)
   - Search: `type="search"`, `enterKeyHint="search"`
   - Passwords: `type="password"` with `44×44px` show/hide toggle (`aria-label="Show password"`)
4. **Validation & Error Feedback:** Validate via Zod on `blur` (then live on `change` once touched). Invalid fields show `1.5px` `--color-error-fg` border + inline `AlertCircle` message directly below the field linked via `aria-describedby`. Never rely on native browser tooltip bubbles.
5. **Sticky Form Submit Bar (Long Forms):** On multi-section forms (`Shop Registration`, `Admin Component Editor`), place the primary submit button cleanly in a non-obscuring sticky footer or at the logical end with clear section progress (`Step 1 of 2`).

### 2.2 Flow-Specific Form Layouts
- **Login / Register:** Google OAuth full-width `48px` button at top → `"or"` divider → stacked Email + Password → full-width primary CTA.
- **Customer Profile (`/account`):** Pre-populated `fullName`, `phone`, `default_city`, `default_state`, `default_pincode`, plus `Saved Addresses` card manager.
- **Shop Registration (`/shop/apply`):** Step 1 (Account Credentials / Verify) → Step 2 (Shop Name, Legal/GST optional, WhatsApp E.164 with `+91` helper, Address/Service Cities, Verification Document Upload dropzone `>= 56px` tap area).
- **Enquiry Form (`/builder` → Review/Submit):** **Auto-filled** from Customer Profile (`fullName`, `phone`, `email`, `city` editable inline) + optional `Purpose` & `Remarks` textarea + `"Submit Enquiry"` (`48px`) CTA (**zero budget/price fields**).
- **Search Forms:** Sticky full-width input inside Builder bottom sheet & Catalogue top bar with instant clear `×` (`44×44px`) and live `aria-live` match count.
- **Administrative Forms (`/admin/components`):** Category selector dynamically renders typed compatibility fields + category-specific attributes in grouped collapsible mobile accordions so Admins can even edit specs on tablet/mobile if needed.
