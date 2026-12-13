# BuildMyRig – Global Search Architecture

## Overview

Phase 34 introduces a unified, role-aware global search engine across the Customer/Public application (`/search`), Shop Owner Dashboard (`/shop/search`), and Super Admin Console (`/admin/search`), backed by `GET /api/v1/search` and `src/services/search.service.ts`.

## Role-Aware Entity Scoping

Resolved server-side via `getPermittedSearchScopes` (`src/lib/validation/search.ts`) and `resolveEffectiveSearchRole` (`src/services/search.service.ts`):

| Effective Role | Permitted Scopes | Privacy Boundaries |
|---|---|---|
| `PUBLIC` (Anonymous) | `ALL`, `SHOPS`, `COMPONENTS`, `CATEGORIES` | Only `APPROVED` active shops, active categories, and `APPROVED` active components. Blocks `BUILDS`, `ENQUIRIES`, `INVENTORY`, `FOLLOW_UPS`, `CUSTOMERS`, `USERS` with HTTP `403`. |
| `CUSTOMER` | `PUBLIC` + `BUILDS`, `ENQUIRIES` | Strictly filtered to `customer_id = context.userId`. Never sees other customers' builds or enquiries. |
| `SHOP_OWNER` (Approved) | `ALL`, `ENQUIRIES`, `INVENTORY`, `FOLLOW_UPS`, `CUSTOMERS`, `COMPONENTS` | Strictly filtered to `shop_id = context.shopId`. `CUSTOMERS` only returns users with enquiries on that shop, masking emails when `STAFF` lacks `SHOP_ENQUIRY_CUSTOMER_PII_VIEW`. |
| `SUPER_ADMIN` | `ALL`, `SHOPS`, `COMPONENTS`, `CATEGORIES`, `ENQUIRIES`, `USERS` | Full platform governance search across statuses. |

## Search Experience & Relevance

1. **Modal & Keyboard Trigger (`GlobalSearchBar`):**
   - Embedded in `CustomerHeader`, `ShopHeader`, and `AdminHeader` (`Ctrl+K` / `⌘K` shortcut + accessible button).
   - Uses a `280ms` debounce and `AbortController` to cancel superseded suggestion fetches during rapid typing.
   - Tracks up to 5 portal-scoped recent searches in `localStorage` without persisting sensitive data.
2. **Full Results & URL Context (`GlobalSearchResultsClient`):**
   - Syncs `q`, `scope`, `sort`, `category`, and `page` into URL search parameters so navigating back preserves context.
   - Scores matches via `computeSearchRelevanceScore` (exact title/SKU > token prefix > technical attribute spec match) and renders fallback popular suggestions when zero matches occur.
   - Enforces `assertNoSearchPriceLeak` on `PUBLIC` and `CUSTOMER` payloads.
