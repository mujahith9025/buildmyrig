# 03 — Complete Design Token Specification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 02 — Three-Layer Token Inventory  
**Authoritative Source:** [tokens.css](file:///d:/My%20Project/BuildMyRig/src/styles/tokens.css) & [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css)

---

## 1. Three-Layer Token Hierarchy (`design-system` Skill Compliant)

1. **Layer 1 — Primitive Tokens (`--bmr-*`, `--brand-*`):** Raw immutable hex colors, spacing multipliers, and base radii.
2. **Layer 2 — Semantic Polarity Tokens (`--color-*`, `--shadow-*`, `--nk-*`):** Context-aware roles dynamically switched between **Warm Frost (`:root`)** and **Obsidian Dark (`.dark`)** and mapped to Tailwind v4 `@theme inline`.
3. **Layer 3 — Component & Layer Dimensions (`--btn-height-*`, `--z-*`):** Shared tactile minimum sizes (`44px+`) and deterministic stacking contexts.

---

## 2. Color Tokens (Warm Frost Light vs. Obsidian Dark)

| Semantic Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Tailwind `@theme` Utility | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `--color-bg` | `#faf7f5` (`--bmr-frost-50`) | `#0b0b0b` (`--bmr-obsidian-900`) | `bg-background` | Primary document canvas |
| `--color-surface` | `#ffffff` (`--bmr-white`) | `#16161a` (`--bmr-obsidian-800`) | `bg-surface` | Primary cards, dialogs, panels |
| `--color-surface-elevated` | `#f1eeec` (`--bmr-frost-100`) | `#1d1e23` (`--bmr-obsidian-750`) | `bg-surface-elevated` | Subtle nested wells, hover states |
| `--color-card` / `--color-card-foreground` | `#ffffff` / `#0b0b0b` | `#16161a` / `#faf7f5` | `bg-card` / `text-card-foreground` | Card containers & ink |
| `--color-popover` / `--color-popover-foreground` | `#ffffff` / `#0b0b0b` | `#1d1e23` / `#faf7f5` | `bg-popover` / `text-popover-foreground` | Menus, selects, popovers |
| `--color-text-primary` | `#0b0b0b` (`--bmr-obsidian-900`) | `#faf7f5` (`--bmr-frost-50`) | `text-foreground` | Headings & primary copy |
| `--color-text-secondary` | `#3c3c3c` (`--bmr-frost-700`) | `#bfbcb9` (`--bmr-obsidian-200`) | `text-secondary-foreground` | Descriptions, labels |
| `--color-text-muted` / `--color-muted` | `#595858` / `#f1eeec` | `#a8a29e` / `#1d1e23` | `text-muted-foreground` / `bg-muted` | Captions, metadata, placeholders |
| `--color-primary` | `#bf3710` (`--bmr-orange-650`) | `#ff6a3d` (`--bmr-orange-400`) | `bg-primary` / `text-primary` | Brand CTAs, active indicators |
| `--color-primary-hover` | `#a52d0c` | `#ff825c` | `hover:bg-primary-hover` | Interactive hover feedback |
| `--color-on-primary` | `#ffffff` | `#0b0b0b` | `text-on-primary` | Guaranteed `>= 5.57:1` / `6.92:1` button ink |
| `--color-secondary` / `--color-on-secondary` | `#e7e3e0` / `#0b0b0b` | `#1d1e23` / `#faf7f5` | `bg-secondary` / `text-on-secondary` | Secondary neutral buttons |
| `--color-accent` / `--color-on-accent` | `#0f766e` / `#ffffff` | `#2dd4bf` / `#0b0b0b` | `bg-accent` / `text-on-accent` | Compatibility & technical accents |
| `--color-border` / `--color-input` | `#d8d4d0` / `#767472` | `#2e2f33` / `#78757a` | `border-border` / `border-input` | Hairlines (`border`) & accessible form controls (`input >= 3.97:1`) |
| `--color-border-strong` / `--color-ring` | `#595858` / `#bf3710` | `#78757a` / `#ff6a3d` | `border-border-strong` / `outline-ring` | Focus rings & emphasized frames |
| `--color-destructive` / `--color-on-destructive` | `#b91c1c` / `#ffffff` | `#f87171` / `#0b0b0b` | `bg-destructive` / `text-on-destructive` | Destructive triggers |
| `--color-success-{bg,fg,border}` | `#f0fdf4` / `#15803d` / `#86efac` | `#052e16` / `#4ade80` / `#166534` | `bg-success-bg` etc. | Verified / In-Stock / Compatible |
| `--color-warning-{bg,fg,border}` | `#fffbeb` / `#92400e` / `#fcd34d` | `#2b1403` / `#fbbf24` / `#92400e` | `bg-warning-bg` etc. | Limited Stock / Needs Review |
| `--color-error-{bg,fg,border}` | `#fef2f2` / `#b91c1c` / `#fca5a5` | `#2b0909` / `#fca5a5` / `#991b1b` | `bg-error-bg` etc. | Incompatible / Validation error |
| `--color-info-{bg,fg,border}` | `#f0f9ff` / `#0369a1` / `#7dd3fc` | `#082f49` / `#38bdf8` / `#0369a1` | `bg-info-bg` etc. | System notices & informational pills |
| `--color-disabled-{bg,fg}` | `#f1eeec` / `#666360` | `#1d1e23` / `#a8a29e` | CSS custom props | Disabled form fields |

### Polarity-Independent Brand Anchors
- `--brand-orange: #f05123`, `--brand-orange-vivid: #ff5123`, `--brand-orange-hover: #e14225`, `--brand-orange-active: #d23327`, `--brand-orange-accessible: #bf3710`
- `--brand-dark-bg: #0b0b0b`, `--brand-dark-black: #000000`, `--brand-dark-surface: #16161a`, `--brand-dark-elevated: #1d1e23`
- `--brand-frost-bg: #faf7f5`, `--brand-frost-surface: #ffffff`, `--brand-frost-elevated: #f1eeec`

---

## 3. Typography Tokens

| Level | Font Family Stack | Size Token / Value | Weight | Line Height | Letter Spacing |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Display Hero (`.bmr-text-display`)** | `var(--font-display)` (`Space Grotesk`) | `--text-display-size: clamp(2.875rem, 11vw, 5.2rem)` | `500` | `1.0` | `-0.025em` |
| **H1** | `var(--font-display)` | `--text-h1-size: clamp(2.125rem, 4.8vw, 3.75rem)` | `600` | `1.04` | `-0.02em` |
| **H2** | `var(--font-display)` | `--text-h2-size: clamp(1.75rem, 3.6vw, 2.75rem)` | `600` | `1.1` | `-0.02em` |
| **H3** | `var(--font-display)` | `--text-h3-size: clamp(1.375rem, 2.2vw, 1.875rem)` | `600` | `1.2` | `-0.01em` |
| **H4 / H5** | `var(--font-display)` | `1.125rem` / `1rem` | `600` | `1.35` / `1.4` | `normal` |
| **Body Large / Body** | `var(--font-sans)` (`Inter`) | `1.125rem` / `1rem` | `400` (`300` hero lead) | `1.5` | `normal` |
| **Body Small / Caption** | `var(--font-sans)` | `0.875rem` / `0.75rem` | `400`–`500` | `1.45` / `1.35` | `normal` |
| **Overline (`.bmr-text-overline`)** | `var(--font-sans)` | `0.6875rem` (`11px`) | `600` | `1.2` | `0.16em` |
| **Button / Navigation** | `var(--font-sans)` | `0.875rem`–`1rem` | `500`–`600` | `1.25` | `0.01em` / `normal` |
| **Technical Specs / Codes** | `var(--font-mono)` (`JetBrains Mono`) | `0.8125rem`–`0.875rem` | `500` | `1.4` | `tabular-nums` |

---

## 4. Spacing, Radii, Shadows & Z-Index Tokens

| Category | Tokens Defined in `tokens.css` |
| :--- | :--- |
| **Spacing Ladder** | `--space-xs: 0.25rem` (`4px`), `--space-sm: 0.5rem` (`8px`), `--space-md: 1rem` (`16px`), `--space-lg: 1.5rem` (`24px`), `--space-xl: 2.5rem` (`40px`), `--space-2xl: 4rem` (`64px`), `--space-3xl: 6rem` (`96px`), `--section-space-y: clamp(3rem, 6vw, 5.5rem)`, `--container-pad-x: clamp(1rem, 3vw, 2rem)`, `--card-pad: 1.25rem`, `--component-gap: 0.75rem` |
| **Border & Radii** | `--radius-sm: 0.25rem`, `--radius-md: 0.5rem`, `--radius-lg: 0.75rem`, `--radius-xl: 1rem`, `--radius-2xl: 1.5rem`, `--radius-pill: 9999px`; Chamfers: `--nk-cut: 12px` (`-xs: 7px`, `-sm: 8px`, `-md: 16px`, `-lg: 26px`, `-xl: 40px`) |
| **Shadows & Focus** | `--shadow-subtle`, `--shadow-card`, `--shadow-md`, `--shadow-elevated`, `--shadow-nav`, `--shadow-sheet`, `--shadow-brand-glow`, `--shadow-focus` (re-calibrated independently for `:root` and `.dark`) |
| **Layering (`z-index`)** | `--z-base: 0`, `--z-elevated: 10`, `--z-sticky: 30`, `--z-floating: 40`, `--z-drawer: 45`, `--z-popover: 50`, `--z-dialog: 60`, `--z-tooltip: 70` |
| **Touch Dimension Minimums** | `--btn-height-md: 2.75rem` (`44px`), `--btn-height-lg: 3rem` (`48px`), `--input-height: 2.75rem`, `--header-height: 4rem`, `--dock-height: 4.5rem` |
