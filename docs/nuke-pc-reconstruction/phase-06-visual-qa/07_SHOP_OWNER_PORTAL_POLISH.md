# Shop Owner Portal Reconstruction & Operations Cohesiveness

## Portal Shell & Mobile Navigation
- **`src/components/shop/shop-sidebar.tsx` & `shop-header.tsx`:** Replaced `bg-info-bg` navigation highlights with `border-primary/25 bg-primary/10 font-semibold text-primary` active states, paired with updated theme-adaptive `BrandMark` (`Partner Shop`) and `backdrop-blur-md` header chrome.
- **`src/components/shop/shop-mobile-dock.tsx`:** Styled active mobile dock route indicators cleanly with `bg-primary/10 font-semibold text-primary rounded-lg` and safe-area padding (`pb-[env(safe-area-inset-bottom)]`).

## Operational Workspace Screens (`Operate` Standards)
- **`src/components/shop/shop-dashboard-client.tsx`:** Added `border-b border-border pb-5` header separation, upgraded shop completion & team cards to `rounded-2xl`, normalized progress transitions (`transition-colors duration-300`), and added `focus-visible` keyboard focus rings to pipeline metric links.
- **`src/components/shop/shop-enquiry-inbox-client.tsx`:** Added `border-b border-border pb-5` header rule, `rounded-2xl` top search & filter strip, and `rounded-full` status quick-filter pills matching the Ember token palette (`border-primary bg-primary font-semibold text-on-primary` when active).
- All shop routes preserve strict multi-tenant shop scoping and zero cross-shop leakage.
