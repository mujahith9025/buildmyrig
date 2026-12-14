# Stage 11 — Accessibility (WCAG 2.2 AA) & Usability Verification

## Automated Axe-Core WCAG 2.2 AA Matrix
- Validated via `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag22aa`) in both **Light** and **Dark** themes across `/`, `/shops`, `/components`, `/builder`, `/visualizer`, `/search`, `/login`, `/shop/login`, `/admin/login` (`foundation.spec.ts`, `phase38-mobile-a11y.spec.ts`, `phase6-portals-qa.spec.ts`, `phase5-motion-3d.spec.ts`):
  - **`0` critical or serious accessibility violations** in Light or Dark mode.

## Keyboard Navigation, Trap Safety & Target Sizing
- **Tab Progression & Focus Rings:** Verified visible focus outlines (`globals.css:107-110` global `:focus-visible` ring + explicit Tailwind `focus-visible:ring-2` classes across cards/buttons) in both Light and Dark themes (`03_shops_desktop_light_focus.png`, `08_shop_login_focus_state.png`, `09_admin_login_dark_focus.png`).
- **Trap-Free Dialogs & Sheets:** Confirmed mobile filter `<Sheet>` dialogs close cleanly via `Escape` (`phase7-production-qa.spec.ts`).
- **3D Showcase Arrow Key Navigation:** Verified `ArrowRight` cycles hardware assembly chapters (`aria-expanded="true"`) cleanly (`phase5-motion-3d.spec.ts`).
- **Touch Targets & Mobile Typography:** Inputs use `text-base md:text-sm` (`16px` mobile font-size guard against iOS Safari auto-zoom) and buttons enforce `min-h-11` / `min-h-12` (`>= 44px`).
- **Reduced Motion:** `prefers-reduced-motion: reduce` disables GSAP entrances/ambient pulse, dampens `OrbitControls`, and sets `globals.css` transition/animation duration fallback.
