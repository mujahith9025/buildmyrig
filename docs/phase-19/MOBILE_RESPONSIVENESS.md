# Phase 19 Mobile-First PC Builder UX & Responsiveness

## 1. Mobile Layout Strategy (`320px–430px` Primary Target)

- **Single-Column Stacked Workspace**: On mobile, `PcBuilderWorkspace` renders the Builder Header, PC Purpose chips, Progress Bar, Core Component Slots, Optional Hardware Accordion, Configuration Summary, and `EnquiryAutofillPanel` in a clean 1-column vertical stack with zero cramped multi-column tables.
- **Mobile Component Picker Bottom Sheet**: Tapping **Add <Category>** or **Change** opens `Sheet side="bottom"` (`max-h-[88dvh]`) with a full-width search bar, stocked-only toggle, scrollable cards (`max-h-[55dvh]`), quick link to component specs, and `min-h-10`/`min-h-11` Select/Replace buttons.
- **Sticky Mobile Bottom Action Bar**: `fixed inset-x-0 bottom-16 z-30 md:hidden` surfaces `Core X/6`, Compatibility status, `Rec. PSU: XXXW+`, and a quick **Save Build** button above the mobile bottom dock (`pb-20 md:pb-0`).
- **Desktop Layout (`lg:grid-cols-12`)**: Switches cleanly at `1024px+` to an 8/4 split with component slots on the left and a sticky `lg:top-20` Configuration Summary & Compatibility Telemetry card on the right.

## 2. Playwright Responsive & Accessibility Results (`tests/e2e/phase19-builder.spec.ts`)

- Verified `/builder` at `320px`, `390px`, `768px`, and `1280px` with **0px horizontal overflow** (`scrollWidth <= clientWidth`), visible Builder Name & Purpose controls, interactive purpose toggle (`aria-pressed="true"`), and **0 critical/serious Axe WCAG 2.1 AA violations**.
