# 04 — Dual-Polarity Theme Engine Architecture

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 02 — Theme Engine & Component Compatibility

---

## 1. Architecture Overview

BuildMyRig preserves and extends its existing **`next-themes`** (`^0.4.6`) class-based theme engine ([theme-provider.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/theme-provider.tsx)) paired with Tailwind CSS v4 `@custom-variant dark (&:where(.dark, .dark *));` in [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css).

### Why Extending Beats Replacing
- Avoids adding a second state manager or duplicate React Context.
- Preserves SSR `suppressHydrationWarning` protection on `<html>` in [layout.tsx](file:///d:/My%20Project/BuildMyRig/src/app/layout.tsx) and `useSyncExternalStore` hydration guard in [theme-toggle.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/theme-toggle.tsx).
- Persists user choice automatically in `localStorage` under explicit key `buildmyrig-theme` (`BMR_THEME_STORAGE_KEY`) while honoring `prefers-color-scheme` system mode (`defaultTheme="system"`, `enableSystem={true}`).

---

## 2. How Dual-Polarity CSS Variables Flow

```text
User / OS Preference (buildmyrig-theme | system)
  -> next-themes sets class="dark" or removes ".dark" on <html> before paint (disableTransitionOnChange)
    -> src/styles/tokens.css switches Layer 2 Semantic Tokens (:root Warm Frost <-> .dark Obsidian Dark)
      -> src/app/globals.css (@theme inline) exposes semantic utilities (bg-background, bg-surface, bg-primary, border-border, etc.)
        -> All 10 shadcn/ui primitives & customer/shop/admin portals re-skin identically without component overrides
```

### Section-Level Polarity Switching Support (For Phase 4 Cadence)
Because BuildMyRig routes share semantic token names (`--color-bg`, `--color-surface`, `--color-text-primary`, `--nk-line`, `--nk-halftone-dot`), later Phase 4 storefront pages can alternate dark (`className="dark bg-background text-foreground"`) and warm-frost bands seamlessly inside a single scrollable page using the exact same tokens—zero hardcoded per-page hex colors needed!

---

## 3. Existing Component Compatibility Verification

Inspected all 10 primitives under `src/components/ui/`:
- `button.tsx` (`bg-primary text-on-primary`, `bg-secondary text-on-secondary`, `bg-accent text-on-accent`, `border-border bg-surface`) -> **100% compatible**; Light Mode uses `#bf3710`/`#ffffff` (`5.57:1`) and Dark Mode uses `#ff6a3d`/`#0b0b0b` (`6.92:1`).
- `card.tsx` (`border-border bg-surface text-foreground`) -> **100% compatible**.
- `badge.tsx` (`border-border bg-surface-elevated text-secondary-foreground`, `bg-info-bg text-primary`, status badges) -> **100% compatible** (`#ff6a3d` on `#082f49` = `4.88:1`, `#bf3710` on `#f0f9ff` = `5.23:1`, `#bf3710` on `#f1eeec` = `4.82:1`).
- `input.tsx` & `select.tsx` (`border-border bg-surface text-foreground placeholder:text-muted-foreground`) -> **100% compatible**.
- `dialog.tsx`, `sheet.tsx`, `alert.tsx`, `switch.tsx`, `skeleton.tsx` -> **100% compatible**; all consume semantic tokens cleanly with `min-h-11` (`44px`) touch compliance preserved.
