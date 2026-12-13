# Phase 06 – Design Tokens & Implementation Standards (`Tailwind CSS` + `shadcn/ui`)

**Date:** 2026-12-11  
**Architecture:** Three-Layer Token System (**Primitive → Semantic → Component**) aligned with `design-system` & `ui-styling` skills.

---

## 1. Three-Layer Token Architecture (`src/styles/tokens.css`)

```css
/* ==========================================================================
   LAYER 1: PRIMITIVE TOKENS (Raw Palette & Scales)
   ========================================================================== */
:root {
  /* Brand Cobalt */
  --bmr-blue-50: #eff6ff;
  --bmr-blue-400: #60a5fa;
  --bmr-blue-300: #93c5fd;
  --bmr-blue-600: #2563eb;
  --bmr-blue-700: #1d4ed8;
  --bmr-blue-800: #1e40af;

  /* Brand Signal Teal */
  --bmr-teal-300: #5eead4;
  --bmr-teal-400: #2dd4bf;
  --bmr-teal-700: #0f766e;
  --bmr-teal-800: #115e59;

  /* Neutrals (Slate) */
  --bmr-slate-50: #f8fafc;
  --bmr-slate-100: #f1f5f9;
  --bmr-slate-200: #e2e8f0;
  --bmr-slate-300: #cbd5e1;
  --bmr-slate-400: #94a3b8;
  --bmr-slate-500: #64748b;
  --bmr-slate-600: #475569;
  --bmr-slate-700: #334155;
  --bmr-slate-800: #1e293b;
  --bmr-slate-900: #111827;
  --bmr-slate-950: #090d16;
  --bmr-slate-ink: #0f172a;
  --bmr-white: #ffffff;

  /* Semantic Status */
  --bmr-green-50: #f0fdf4;  --bmr-green-300: #86efac; --bmr-green-400: #4ade80; --bmr-green-700: #15803d; --bmr-green-800: #166534; --bmr-green-950: #052e16;
  --bmr-amber-50: #fffbeb;  --bmr-amber-300: #fcd34d; --bmr-amber-400: #fbbf24; --bmr-amber-800: #92400e; --bmr-amber-950: #451a03;
  --bmr-red-50: #fef2f2;    --bmr-red-300: #fca5a5;   --bmr-red-700: #b91c1c;   --bmr-red-800: #991b1b;   --bmr-red-950: #450a0a;
  --bmr-sky-50: #f0f9ff;    --bmr-sky-300: #7dd3fc;   --bmr-sky-400: #38bdf8;   --bmr-sky-700: #0369a1;   --bmr-sky-950: #082f49;

  /* Radii & Shadows */
  --radius-sm: 0.375rem; /* 6px */
  --radius-md: 0.5rem;   /* 8px */
  --radius-lg: 0.75rem;  /* 12px */
  --radius-xl: 1rem;     /* 16px */
  --shadow-sm: 0 1px 2px 0 rgb(15 23 42 / 0.05);
  --shadow-md: 0 4px 12px -2px rgb(15 23 42 / 0.08);
  --shadow-sheet: 0 -8px 24px -4px rgb(15 23 42 / 0.14);
}

/* ==========================================================================
   LAYER 2: SEMANTIC TOKENS (Light Default & .dark Override)
   ========================================================================== */
:root {
  --color-bg: var(--bmr-slate-50);
  --color-surface: var(--bmr-white);
  --color-surface-elevated: var(--bmr-slate-100);
  --color-text-primary: var(--bmr-slate-ink);
  --color-text-secondary: var(--bmr-slate-700);
  --color-text-muted: var(--bmr-slate-600);
  --color-border: var(--bmr-slate-300);
  --color-border-strong: var(--bmr-slate-500);

  --color-primary: var(--bmr-blue-700);
  --color-primary-hover: var(--bmr-blue-800);
  --color-on-primary: var(--bmr-white);
  --color-secondary: var(--bmr-slate-200);
  --color-on-secondary: var(--bmr-slate-ink);
  --color-accent: var(--bmr-teal-700);
  --color-accent-hover: var(--bmr-teal-800);
  --color-on-accent: var(--bmr-white);
  --color-ring: var(--bmr-blue-700);

  --color-success-bg: var(--bmr-green-50); --color-success-fg: var(--bmr-green-700); --color-success-border: var(--bmr-green-300);
  --color-warning-bg: var(--bmr-amber-50); --color-warning-fg: var(--bmr-amber-800); --color-warning-border: var(--bmr-amber-300);
  --color-error-bg: var(--bmr-red-50);     --color-error-fg: var(--bmr-red-700);     --color-error-border: var(--bmr-red-300);
  --color-info-bg: var(--bmr-sky-50);      --color-info-fg: var(--bmr-sky-700);      --color-info-border: var(--bmr-sky-300);
  --color-disabled-bg: var(--bmr-slate-100); --color-disabled-fg: var(--bmr-slate-500);

  /* Layer 3: Component Tokens */
  --btn-height-md: 2.75rem; /* 44px */
  --btn-height-lg: 3rem;    /* 48px */
  --input-height: 2.75rem;  /* 44px */
  --header-height: 3.5rem;  /* 56px mobile */
  --dock-height: 4rem;      /* 64px mobile */
}

.dark {
  --color-bg: var(--bmr-slate-950);
  --color-surface: var(--bmr-slate-900);
  --color-surface-elevated: var(--bmr-slate-800);
  --color-text-primary: var(--bmr-slate-50);
  --color-text-secondary: var(--bmr-slate-300);
  --color-text-muted: var(--bmr-slate-400);
  --color-border: var(--bmr-slate-800);
  --color-border-strong: var(--bmr-slate-500);

  --color-primary: var(--bmr-blue-400);
  --color-primary-hover: var(--bmr-blue-300);
  --color-on-primary: var(--bmr-slate-950);
  --color-secondary: var(--bmr-slate-800);
  --color-on-secondary: var(--bmr-slate-50);
  --color-accent: var(--bmr-teal-400);
  --color-accent-hover: var(--bmr-teal-300);
  --color-on-accent: var(--bmr-slate-950);
  --color-ring: var(--bmr-blue-400);

  --color-success-bg: var(--bmr-green-950); --color-success-fg: var(--bmr-green-400); --color-success-border: var(--bmr-green-800);
  --color-warning-bg: var(--bmr-amber-950); --color-warning-fg: var(--bmr-amber-400); --color-warning-border: var(--bmr-amber-800);
  --color-error-bg: var(--bmr-red-950);     --color-error-fg: var(--bmr-red-300);     --color-error-border: var(--bmr-red-800);
  --color-info-bg: var(--bmr-sky-950);      --color-info-fg: var(--bmr-sky-400);      --color-info-border: var(--bmr-sky-700);
  --color-disabled-bg: var(--bmr-slate-800); --color-disabled-fg: var(--bmr-slate-500);
}
```

---

## 2. Tailwind CSS & `shadcn/ui` Implementation Standards (`Task 8`)

1. **Single Theme Source (`@theme inline` in `globals.css`):** Map Tailwind v4 utilities (`bg-primary`, `text-muted-foreground`, `border-border`, `rounded-lg`, `font-display`, `font-sans`, `font-mono`) directly to the semantic CSS custom properties above—**zero arbitrary hex values** (`bg-[#...]`) inside JSX components.
2. **`shadcn/ui` Customization Strategy:**
   - Install primitives cleanly in `src/components/ui/` (`button`, `card`, `input`, `select`, `dialog`, `drawer`/`sheet`, `badge`, `tabs`, `switch`, `checkbox`, `radio-group`, `tooltip`, `skeleton`, `table`, `sonner` toast).
   - Override default `shadcn/ui` heights (`h-9` → `min-h-11` `44px`) globally inside `ui/button.tsx`, `ui/input.tsx`, and `ui/select.tsx` so mobile touch accessibility is automatic across all 3 role portals.
   - Standardize icon sizing (`size-4` `16px` inside buttons/badges, `size-5` `20px` in nav/headers, `size-6` `24px` in section headers, `size-12` `48px` in empty states) using `lucide-react` exclusively.
3. **Strict Design Guardrails (Avoid List):**
   - No random one-off colors or default Tailwind `blue-500`/`purple-500` overrides.
   - No inconsistent border radii (stick strictly to `6px` / `8px` / `12px` / `16px` / `full`).
   - No uncontrolled heavy `box-shadow` stacks (use `1px` border + `--shadow-sm` / `--shadow-md`).
   - No repeated custom CSS files or multiple CSS-in-JS engines (Tailwind CSS + `tokens.css` only—fixing NukePC's 4-engine bloat).
   - No differing button styles for identical actions (always `variant="default"` for primary submit, `variant="secondary"` for neutral, `variant="outline"` for swap/cancel, `variant="destructive"` for delete/suspend).
   - No decorative multi-stop gradients on cards or buttons.
