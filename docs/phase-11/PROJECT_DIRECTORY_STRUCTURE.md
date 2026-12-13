# Phase 11 – Project Directory Structure

All BuildMyRig source code, database migration scripts, tests, and documentation reside inside `d:\My Project\BuildMyRig\`.

```text
BuildMyRig/
├── .env.example                 # Non-secret environment template
├── .gitignore                   # Excludes .env*, node_modules, .next, playwright artifacts
├── .prettierrc                  # Prettier formatting rules
├── eslint.config.mjs            # Flat ESLint configuration (Next.js + TS)
├── next.config.ts               # Next.js 16 + Turbopack Tailwind configuration
├── package.json                 # Project dependencies and npm scripts
├── playwright.config.ts         # E2E responsive + Axe test runner configuration
├── tsconfig.json                # Strict TypeScript settings + @/* path mapping
├── vitest.config.mts            # Vitest unit test runner configuration
├── public/
│   └── favicon.svg              # Original BuildMyRig 2x2 grid vector mark
├── supabase/
│   ├── README.md                # Setup instructions and bucket taxonomy
│   └── migrations/
│       └── 0001_phase04_schema_reference.sql  # Reference PostgreSQL schema (non-executed)
├── src/
│   ├── proxy.ts                 # Next.js 16 session refresh & route guard proxy
│   ├── app/
│   │   ├── layout.tsx           # Root HTML, Google Fonts, ThemeProvider, SkipLink, Toaster
│   │   ├── globals.css          # Tailwind v4 @theme bindings, focus rules, 16px mobile input rule
│   │   ├── api/v1/health/route.ts
│   │   ├── (auth)/              # Unauthenticated & role sign-in shell
│   │   ├── (customer)/          # Customer-facing application route group
│   │   ├── (shop)/shop/         # Shop owner portal route group
│   │   └── (admin)/admin/       # Super admin console route group
│   ├── components/
│   │   ├── ui/                  # alert, badge, button, card, dialog, input, select, sheet, skeleton, switch
│   │   ├── shared/              # brand-mark, placeholder-page, skip-link, status-badge, theme-provider, theme-toggle
│   │   ├── customer/            # customer-header, customer-mobile-dock, customer-footer
│   │   ├── shop/                # shop-nav, shop-header, shop-sidebar, shop-mobile-dock
│   │   └── admin/               # admin-nav, admin-header, admin-sidebar
│   ├── hooks/
│   │   └── use-media-query.ts
│   ├── lib/
│   │   ├── api/                 # errors.ts, response.ts
│   │   ├── auth/                # roles.ts, permissions.ts, guards.ts
│   │   ├── supabase/            # client.ts, server.ts, admin.ts, middleware.ts, storage.ts
│   │   ├── validation/          # common.ts, price-guard.ts
│   │   ├── env.ts
│   │   ├── logger.ts
│   │   └── utils.ts
│   ├── services/
│   │   └── health.service.ts
│   ├── styles/
│   │   └── tokens.css           # Phase 06 3-layer CSS tokens (light + .dark)
│   └── types/
│       └── database.types.ts    # Phase 04 enums & table Row/Insert/Update types
├── tests/
│   ├── unit/                    # auth-permissions, backend-foundation, price-guard
│   └── e2e/                     # foundation.spec.ts (responsive + Axe + health endpoint)
└── docs/
    ├── phase-00/ ... phase-10/
    └── phase-11/
```
