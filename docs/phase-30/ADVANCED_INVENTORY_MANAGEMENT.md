# Phase 30 – Advanced Inventory, Stock Management & Component Availability

## 1. Objective
Upgrade BuildMyRig's Phase 16 shop inventory (`shop_components`) into an auditable, concurrency-safe stock accounting, movement ledger, explicit reservation, bulk/CSV synchronization, and reporting system — while preserving Super Admin governance over the master `components` catalogue and strict multi-vendor shop isolation.

## 2. Core Principles
- **Central Master Catalogue vs. Shop Stock Separation**: Super Admin controls global component definitions and technical specifications (`components`). Approved shops independently govern unit quantities, thresholds, private SKUs/notes, availability states, movements, and reservations (`shop_components`, `stock_movements`, `stock_reservations`).
- **Strict Tenant Isolation**: Every query and mutation verifies `SHOP_INVENTORY_MANAGE` or `SHOP_DASHBOARD_VIEW` against the authenticated user's `shop_id`. Cross-shop inventory IDs return `404 NOT_FOUND` to block tenant enumeration.
- **Commercial Privacy**: Purchase prices, internal selling quotes, supplier notes, and shop inventory counts (`stock_quantity`, `reserved_quantity`) are never exposed to customers. Customer endpoints expose safe categorical availability (`AVAILABLE`, `LIMITED`, `OUT_OF_STOCK`, `TEMPORARILY_UNAVAILABLE`, `DISCONTINUED`).
- **Enquiry Snapshot Preservation**: Creating customer PC builds or enquiries does not lock shop stock and never alters previously frozen `enquiry_items.availability_at_submit` snapshots.

## 3. Capabilities Implemented
- Quantitative accounting (`stock_quantity`, `reserved_quantity`, generated `available_quantity`, `min_stock_threshold`, `max_stock_threshold`, `version`).
- Immutable append-only `stock_movements` history with `STOCK_RECEIVED`, `STOCK_ISSUED`, `STOCK_ADJUSTMENT`, `STOCK_CORRECTION`, `STOCK_RESERVATION`, `RESERVATION_RELEASE`, and `INITIAL_STOCK`.
- Optimistic version locking (`409 CONFLICT` on stale `expectedVersion`) plus row-locked atomic PostgreSQL RPC `adjust_shop_stock_atomic`.
- Explicit shop-authorized `stock_reservations` with expiry release (`EXPIRED`), manual `RELEASE`, `CANCEL`, and `CONSUME` fulfillment.
- Deduplicated low-stock and depletion internal notifications (`SHOP_LOW_STOCK_ALERT`, `SHOP_STOCK_DEPLETED`) dispatched to active shop `OWNER`/`MANAGER` members.
- Batch bulk updates, dry-run CSV import preview (`PREVIEW`) vs atomic commit (`APPLY`), and formula-safe CSV inventory & report exports.
- Mobile-first `/shop/inventory` UI (`ShopInventoryClient`) and Super Admin aggregate stock visibility (`AdminComprehensiveAnalyticsDto.catalogueStats`).
