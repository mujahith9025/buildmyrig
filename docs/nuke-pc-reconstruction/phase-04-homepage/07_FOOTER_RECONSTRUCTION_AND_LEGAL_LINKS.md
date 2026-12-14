# 07 — Obsidian Footer Reconstruction & Link Integrity

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Visual Alignment (`src/components/customer/customer-footer.tsx`)

- Restored deep Obsidian anchor footer (`bg-obsidian text-frost border-t border-white/10`) aligning cleanly with `home_footer_1440x900.png`.
- Embedded decorative `.nk-halftone-fade` dot pattern (`aria-hidden="true"`, `pointer-events-none`) bottom-right without interfering with link legibility.
- Mounted white/ember SVG wordmark `<BrandMark href="/" logoVariant="svg-dark" />` (never inverting black SVG marks onto dark grounds) plus chamfered `"Start a Custom Build"` CTA (`bg-ember`).

---

## 2. Verified Link Architecture & Touch Accessibility

All navigation links map strictly to live implemented Next.js App Router pages, maintaining `min-h-11` (`44px`) touch target height across mobile, tablet, and desktop:

- **Platform (`6`):** `/shops`, `/builder`, `/components`, `/visualizer`, `/compare`, `/search`
- **Accounts & Shops (`5`):** `/my-builds`, `/my-enquiries`, `/account`, `/shop/apply`, `/shop/login`
- **Legal & Notices (`3`):** `/privacy`, `/terms`, `/disclaimer`

---

## 3. Mobile Dock Clearance Verification

- Footer applies `pb-36 pt-14 min-[1100px]:pb-12` (`144px` mobile/tablet bottom clearance).
- Visual screenshot verification (`14_mobile_390_footer.png`) confirms the bottom legal disclaimer and architecture attribution lines remain completely unobscured above the raised `+ BUILD NOW` mobile floating dock orb at `390×844`.
