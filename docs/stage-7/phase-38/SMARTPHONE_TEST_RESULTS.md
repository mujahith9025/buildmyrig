# BuildMyRig – Smartphone Viewport Test Results (`320px` – `430px`)

## Tested Smartphone Viewports (`tests/e2e/phase38-mobile-a11y.spec.ts` — `RESP-14-01`)

| Viewport | Device Class | Tested Routes | Horizontal Overflow | Header Clipping | Status |
|---|---|---|---|---|---|
| `320 × 568` | Compact Smartphone (iPhone SE 1st Gen) | `/`, `/shops`, `/components`, `/builder`, `/visualizer`, `/compare`, `/search`, `/login`, `/shop/login`, `/admin/login` | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |
| `360 × 800` | Standard Android Small | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |
| `375 × 812` | iPhone 12/13 Mini | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |
| `390 × 844` | iPhone 14/15 Standard | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |
| `393 × 873` | Pixel 7 / 8 | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |
| `412 × 915` | Pixel Pro / Galaxy S Ultra | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |
| `430 × 932` | iPhone 15 Pro Max | Same 10 routes | `0 / 10` (`false`) | `0 / 10` (`false`) | **Pass** |

## Mobile Interaction Notes

- At `320 × 568`, `CustomerHeader` keeps Hamburger (`44px`), `BrandMark`, `GlobalSearchBar` (`44px`), `NotificationBell`, `ThemeToggle`, and `Account` inside the single header row with zero overflow (`scrollWidth <= clientWidth`), and opening the `Sheet` navigation drawer functions cleanly.
- Physical iOS Safari & Android Chrome device runs remain recommended during staging QA (automated runs executed in Chromium).
