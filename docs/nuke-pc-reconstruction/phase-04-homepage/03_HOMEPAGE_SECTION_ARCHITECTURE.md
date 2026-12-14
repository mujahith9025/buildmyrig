# 03 — Homepage Section Architecture & Token Polarity Map

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Layout Container Strategy (`src/app/(customer)/layout.tsx`)

- Preserved `max-w-7xl px-4 py-6 sm:px-6 lg:px-8` across all 21 inner customer pages untouched.
- Added Tailwind v4 `:has()` override on `<main id="main-content">`:
  `has-[#home-story-root]:max-w-none has-[#home-story-root]:p-0`
- Root page `src/app/(customer)/page.tsx` wraps the six narrative `<section>` bands inside `<div id="home-story-root" className="w-full overflow-x-clip">`, eliminating `100vw` scrollbar overflow bugs across Windows viewports.

---

## 2. Alternating 7-Band Polarity Sequence

1. `data-home-section="hero"` (`bg-obsidian text-frost`): Deep `#0b0b0b` hardware canvas uniting seamlessly with Phase 3 floating glass `CustomerHeader`.
2. `data-home-section="workload-explorer"` (`bg-obsidian-black text-frost`): True `#000000` canvas maximizing visual pop for moody studio photography strips.
3. `data-home-section="shop-trust"` (`bg-obsidian text-frost`): Returns cleanly to `#0b0b0b` with `#111114` divided process columns and live database shops when configured.
4. `data-home-section="visualizer-showcase"` (`bg-obsidian text-frost`): Continues obsidian immersion for the 3D showcase orb + numbered inspection spec list.
5. `data-home-section="how-it-works"` (`bg-frost text-obsidian-ink dark:bg-obsidian-panel dark:text-frost`): Sharp Warm Frost `#faf7f5` editorial contrast pivot pairing crisp `#111114` chamfered rig card against open typography.
6. `data-home-section="faq"` (`bg-frost text-obsidian-ink dark:bg-obsidian-panel dark:text-frost`): Continues Warm Frost ground with elevated white FAQ panel (`bg-frost-surface dark:bg-obsidian-surface`).
7. `<footer>` (`CustomerFooter`, `bg-obsidian text-frost`): Drops cleanly back to `#0b0b0b` anchor strip with bottom-right `.nk-halftone-fade` dot pattern.

---

## 3. Token Governance (`src/app/globals.css`)

Mapped clean semantic aliases inside `@theme inline` referencing existing `tokens.css` variables (`--color-obsidian`, `--color-obsidian-black`, `--color-obsidian-panel`, `--color-obsidian-surface`, `--color-obsidian-elevated`, `--color-obsidian-ink`, `--color-obsidian-muted`, `--color-frost`, `--color-frost-surface`, `--color-frost-border`, `--color-frost-border-strong`, `--color-frost-muted`, `--color-frost-subtle`, `--color-ember`, `--color-ember-hover`, `--color-ember-bright`, `--color-ember-soft`) plus dedicated lighting classes (`.bmr-hero-glow-top`, `.bmr-hero-glow-ambient`, `.bmr-ember-core-glow`, `.bmr-cta-glow`, `.bmr-pill-glow`, `.bmr-orb-glow`), achieving **0 colour-literal violations in Hallmark `sloplint`**.
