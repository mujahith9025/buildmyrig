# 06 — How It Works & FAQ Accessibility Design

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Section 05 — `HomeHowItWorksSection` (`src/components/customer/home/home-how-it-works.tsx`)

- **Dual-Polarity Transition:** Switches cleanly from obsidian hardware bands to Warm Frost (`bg-frost text-obsidian-ink dark:bg-obsidian-panel dark:text-frost`) anchored by `.nk-rule` and chamfered `.nk-cut-sm` `"Start Configuring"` action linking to `/builder`.
- **Left Stage:** Chamfered `.nk-cut-lg` dark enclosure holding `/images/home/how-it-works-rig.jpg` (`1024x1024`) with a truthful technical subtitle (`Verified Modular Pipeline`).
- **Right Interactive Accordion:**
  - Five numbered milestones (`01.`–`05.`) mapping to actual BuildMyRig routes (`/shops`, `/components`, `/builder`, `/visualizer`, `/my-enquiries`).
  - Full ARIA accordion pattern: native `<button type="button" id="how-it-works-trigger-0X" aria-expanded={isOpen} aria-controls="how-it-works-panel-0X">` controlling `<div role="region" id="how-it-works-panel-0X" aria-labelledby="..." hidden={!isOpen}>`.
  - Touch targets span `min-h-[60px]` full row width with crisp `Plus` / `X` square visual states.

---

## 2. Section 06 — `HomeFaqSection` (`src/components/customer/home/home-faq.tsx`)

- **4:8 Editorial Split:** Matches `home_section_10_y7081.png` proportions cleanly (`lg:col-span-4` heading, `.nk-rule`, intro, and `"Explore Approved Shops"` CTA; `lg:col-span-8` white bordered FAQ container `bg-frost-surface dark:bg-obsidian-surface`).
- **Active Rail & Visual Indicators:** Open question row displays `border-l-[3px] border-l-ember dark:border-l-ember-bright` alongside dark obsidian square toggle `X` (`bg-obsidian text-white`).
- **Factually Verified Questions (`6` items):**
  1. Why BuildMyRig keeps part prices private (shop quotations, price-guard boundary).
  2. Building when a shop lacks stock on a specific item (`Available`, `Out of Stock`, `Not Stocked`).
  3. Deterministic compatibility evaluation (`Compatible`, `Incompatible`, `Needs Review`).
  4. Honest WhatsApp handoff semantics (manual confirmation vs automatic marking).
  5. Public exploration vs authenticated saving/tracking (`/builder`, `/visualizer`, `/my-builds`).
  6. Shop onboarding & admin verification via `/shop/apply`.
- Verified via Playwright (`Enter` key toggling and click toggling) and WCAG 2.2 AA Axe checks across both light and dark modes (`0` critical/serious violations).
