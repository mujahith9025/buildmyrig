# Complete Application Route & Workflow Inventory

Verified directly against `src/app/` (`56` `page.tsx` routes and `101` API/callback `route.ts` endpoints across Next.js 16.5.0 App Router).

## A. Public & Customer Portal (`(customer)` & Public APIs)
- **Public Discovery & Configuration Routes (Unauthenticated browse + authenticated enhancement):**
  - `/` (`(customer)/page.tsx`): 7-section NukePC-reconstructed homepage, workload explorer, interactive 3D hardware stage (lazy-loaded on click only), FAQ/How-It-Works accordions.
  - `/shops`, `/shops/[slug]`: Approved shop directory with sticky `260px` desktop filter rail & mobile `<Sheet>`, public shop profiles, fulfillment modes, reviews, and cookie-backed shop selection (`Select This Shop`).
  - `/components`, `/components/category/[slug]`, `/components/[slug]`: Master catalogue browsing with spec filters, category-specific specs, stock availability for active shop, zero pricing fields.
  - `/builder`: Interactive custom PC builder (`PcBuilderWorkspace`), live rule-based compatibility check, PSU calculator, purpose presets, draft cookie/server sync, lazy 3D/2D schematic view.
  - `/visualizer`, `/compare`, `/search`: Standalone 3D cabinet & internal component visualizer (`Pc3DCanvas`), side-by-side component & build comparison (`/compare`), role-scoped global search (`/search`).
  - Legal & offline support: `/privacy`, `/terms`, `/disclaimer`, `/offline`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`.
- **Authenticated Customer Routes (`role === CUSTOMER`, enforced by `src/lib/supabase/middleware.ts` & page/API guards):**
  - `/my-builds`, `/my-builds/[id]`, `/my-builds/[id]/summary`, `/my-builds/[id]/submit`: Saved builds CRUD, duplication, compatibility/PSU readiness summary, validated enquiry creation (`create_enquiry_atomic`).
  - `/my-enquiries`, `/my-enquiries/[id]`: Enquiry pipeline tracker, shop-visible timeline updates, manual WhatsApp click-to-chat deep link generation.
  - `/notifications`, `/account`, `/account/settings`: In-app notification inbox, profile & saved addresses management, account password updates / deactivation.

## B. Authentication Portals (`(auth)` & `/auth/callback`)
- `/login`, `/register`, `/forgot-password`, `/reset-password`: Customer auth & recovery flows (public `/register` creates `CUSTOMER` profiles only).
- `/shop/login`, `/shop/apply`: Shop owner login + multi-field storefront application / invite token onboarding.
- `/admin/login`: Dedicated Super Admin entry (zero public self-registration path).
- `/auth/callback/route.ts`: Supabase SSR PKCE code exchange handler.

## C. Shop Owner & Staff Portal (`(shop)`)
- `/shop/pending`: Holding state for unapproved (`PENDING_APPROVAL` / `REJECTED` / `SUSPENDED`) shop owners.
- **Approved Shop Operational Routes (`SHOP_OWNER` + `approval_status === 'APPROVED'`):**
  - `/shop/dashboard`, `/shop/profile`, `/shop/settings`: Storefront profile, image uploads (JPEG/PNG/WebP magic-byte validated), visibility toggles, team membership.
  - `/shop/inventory`: Master-linked shop stock management, stock movements ledger (`adjust_shop_stock_atomic`), CSV import/export, reservations, low-stock thresholds.
  - `/shop/enquiries`, `/shop/enquiries/[id]`, `/shop/follow-ups`, `/shop/customers`, `/shop/reviews`, `/shop/reports`, `/shop/search`: Strict tenant-scoped CRM, validated status transitions, internal notes, follow-up reminders, review replies/flags, CSV analytics exports.

## D. Super Admin Governance Portal (`(admin)`)
- **Admin Routes (`role === SUPER_ADMIN`, `requireSuperAdmin()` across every endpoint):**
  - `/admin/dashboard`, `/admin/analytics`, `/admin/shop-performance`: Platform KPIs, trends, and CSV governance exports.
  - `/admin/shops`, `/admin/shops/[id]`: Shop application approvals, rejections, suspensions, SHA-256 hashed owner invitations.
  - `/admin/users`, `/admin/categories`, `/admin/components`, `/admin/components/[id]`: User lifecycle governance, master component & category administration, pending component proposals moderation.
  - `/admin/enquiries`, `/admin/reviews`, `/admin/audit-logs`, `/admin/settings`, `/admin/search`: Cross-platform moderation, immutable security audit log inspection, global configuration.
