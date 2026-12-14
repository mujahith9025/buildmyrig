# Authentication Portals & Session Shell Verification

## Unified Auth Shell Consistency (`/login`, `/register`, `/shop/login`, `/shop/apply`, `/admin/login`)
- **Theme-Adaptive BrandMark:** All `(auth)` shells inherit the Phase 06 updated `BrandMark` displaying crisp `/brand/buildmyrig-wordmark-light.svg` in Light Mode and `/brand/buildmyrig-wordmark-dark.svg` in Dark Mode paired with an `Account Access` subtitle pill and header `ThemeToggle`.
- **Direct Visual Evidence:**
  - `screenshots/10_desktop_light_shop_login.png` confirms clean form spacing, semantic warning callout when `.env.local` is absent locally, accessible contrast, and clean alignment on Light surfaces (`#faf7f4` / `#ffffff`).
  - `screenshots/11_desktop_dark_admin_login.png` confirms high-contrast Dark Mode inputs, warning alert legibility, Ember CTA fill, and zero legacy sky-blue/teal artifacting.
- **Role-Boundary Enforcement:** Public self-registration remains restricted to Customers (`CUSTOMER` role via backend enforcement); Shop Owners onboard via Super Admin invite links or `/shop/apply` approval queues; `/admin/login` exposes no public signup link.
