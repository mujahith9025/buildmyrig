# BuildMyRig – Tablet Viewport Test Results (`768px` – `1024px`)

## Tested Tablet Viewports (`tests/e2e/phase38-mobile-a11y.spec.ts` — `RESP-14-01`)

| Viewport | Orientation / Breakpoint | Tested Routes | Horizontal Overflow | Header Clipping | Navigation Pattern | Status |
|---|---|---|---|---|---|---|
| `768 × 1024` | Portrait (`md` breakpoint) | `/`, `/shops`, `/components`, `/builder`, `/visualizer`, `/compare`, `/search`, `/login`, `/shop/login`, `/admin/login` | `0 / 10` (`false`) | `0 / 10` (`false`) | Drawer menu + 2-col grids + Bottom dock hidden (`md:hidden`) | **Pass** |
| `820 × 1180` | iPad Air Portrait | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | Drawer menu + adaptive 2-col layout | **Pass** |
| `1024 × 768` | Landscape (`lg` breakpoint) | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | Full horizontal desktop header links + split builder/visualizer panels | **Pass** |
