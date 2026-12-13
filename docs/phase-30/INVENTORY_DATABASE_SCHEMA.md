# Phase 30 – Inventory Database Schema (`0017_phase30_advanced_inventory.sql`)

## 1. Extended `public.shop_components` Columns
| Column | Type | Constraints / Behavior |
|---|---|---|
| `stock_quantity` | `INT NOT NULL DEFAULT 0` | `CHECK (stock_quantity >= 0)` |
| `reserved_quantity` | `INT NOT NULL DEFAULT 0` | `CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity)` |
| `available_quantity` | `INT GENERATED ALWAYS` | `GREATEST(stock_quantity - reserved_quantity, 0) STORED` |
| `min_stock_threshold` | `INT NOT NULL DEFAULT 2` | `CHECK (min_stock_threshold >= 0)` |
| `max_stock_threshold` | `INT` | `CHECK (max_stock_threshold IS NULL OR max_stock_threshold >= min_stock_threshold)` |
| `version` | `INT NOT NULL DEFAULT 1` | Optimistic lock counter incremented per stock/reservation change |
| `last_stock_update_at` | `TIMESTAMPTZ` | Updated automatically on stock mutations |

## 2. New Enums & Tables
### Enums
- `stock_movement_type`: `INITIAL_STOCK`, `STOCK_RECEIVED`, `STOCK_ISSUED`, `STOCK_ADJUSTMENT`, `STOCK_CORRECTION`, `STOCK_RESERVATION`, `RESERVATION_RELEASE`.
- `stock_reservation_status`: `ACTIVE`, `RELEASED`, `EXPIRED`, `CANCELLED`, `CONSUMED`.

### `public.stock_movements`
- Immutable append-only audit ledger (`id`, `shop_id`, `inventory_id`, `component_id`, `movement_type`, `quantity`, `previous_stock`, `new_stock`, `previous_reserved`, `new_reserved`, `reason`, `reference_type`, `reference_id`, `performed_by`, `created_at`).
- Trigger `trg_prevent_stock_movement_mutation` rejects `UPDATE` and `DELETE`; `REVOKE UPDATE, DELETE` is enforced for `authenticated` and `anon`.
- Trigger `trg_guard_stock_movements_tenant` verifies `inventory_id` belongs to matching `(shop_id, component_id)`.

### `public.stock_reservations`
- Explicit shop holds (`id`, `shop_id`, `inventory_id`, `component_id`, `enquiry_id`, `build_reference`, `reserved_quantity`, `status`, `reason`, `expires_at`, `created_by`, `released_by`, `released_at`, `release_reason`, `created_at`, `updated_at`).
- RLS restricts both tables to active shop members (`OWNER`, `MANAGER`, `STAFF`) for their own `shop_id`, plus Super Admin read-only visibility; `0` customer policies.

### Transactional RPC
- `public.adjust_shop_stock_atomic(...)` acquires a row lock (`SELECT ... FOR UPDATE`), validates `p_expected_version` and non-negative invariants, derives availability, updates `shop_components`, and appends `stock_movements` atomically.
