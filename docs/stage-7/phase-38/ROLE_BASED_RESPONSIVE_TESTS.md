# BuildMyRig – Role-Based Responsive QA Results

## Three-Role Viewport Verification Scope

1. **Customer Role & Public Flows (`RESP-14-01`, `CUS-E2E-01`):**
   - Verified directly in Chromium across all 14 viewports (`320×568` through `1920×1080`) on `/`, `/shops`, `/components`, `/builder`, `/visualizer`, `/compare`, `/search`, `/login`.
   - Verified `CustomerMobileDock`, `CustomerHeader` drawer (`Sheet`), builder purpose chips (`min-h-11`), category chips (`min-h-11`), 3D visualizer controls (`min-h-11`) & `2D Schematic Fallback`, and `ShopPublicReviews` rating histogram (`min-h-10`).
   - Authenticated customer routes (`/my-builds`, `/my-enquiries`, `/account`, `/notifications`) verified responsive card/grid source layout; live authenticated browser renders await `.env.local` Supabase credentials (`AUTH-CUS-LIVE-01`).

2. **Shop Owner Role (`SHOP_OWNER`):**
   - Verified `/shop/login` across all 14 viewports (`0` horizontal overflow, `0` severe Axe violations).
   - Verified Shop Portal source layout responsiveness: collapsible `ShopHeader` mobile drawer + `ShopMobileDock` (`min-h-14` bottom navigation) + card-based UIs across `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/follow-ups`, `/shop/customers`, `/shop/reviews`, `/shop/reports`, `/shop/profile`, `/shop/settings`, and `/shop/search`, with sub-44px operational buttons upgraded to `min-h-10` / `min-h-11`.
   - Live authenticated dashboard browser capture remains gated until `.env.local` + `QA_SHOP_*` credentials are provided (`AUTH-SHOP-LIVE-01`).

3. **Super Admin Role (`SUPER_ADMIN`):**
   - Verified `/admin/login` across all 14 viewports (`0` horizontal overflow, `0` severe Axe violations).
   - Verified Admin Console responsive structure: `AdminHeader` mobile drawer (`Sheet`), single/multi-column KPI cards (`grid-cols-2 lg:grid-cols-5`), and card-first moderation queues across `/admin/dashboard`, `/admin/shops`, `/admin/users`, `/admin/categories`, `/admin/components`, `/admin/reviews`, `/admin/analytics`, `/admin/settings`, and `/admin/search`.
   - Live authenticated admin browser capture awaits `.env.local` + `QA_ADMIN_*` credentials (`AUTH-ADMIN-LIVE-01`).
