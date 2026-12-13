# Phase 30 – Stock Movement Rules

## 1. Supported Operations (`STOCK_ADJUSTMENT_OPERATIONS`)
| Operation | Movement Type Recorded | Quantity Rule |
|---|---|---|
| `INCREASE` | `STOCK_RECEIVED` | Must be `> 0`; `new_stock = current + quantity` |
| `REDUCE` | `STOCK_ISSUED` | Must be `> 0`; rejects if `current - quantity < 0` or `< reserved_quantity` |
| `CORRECT` | `STOCK_CORRECTION` | Must be `>= 0` and `>= reserved_quantity`; sets exact physical count |
| `SET_OUT_OF_STOCK` | `STOCK_ADJUSTMENT` | Requires `reserved_quantity === 0`; sets physical stock to `0` |
| `RESTORE` | `STOCK_RECEIVED` | Sets stock to `current + quantity` (minimum `1` unit) and restores availability |

## 2. Mandatory Accountability & Concurrency Controls
1. Every movement requires a non-empty `reason` (`3–300` characters) and records `performed_by` from the verified session (`context.userId`).
2. `expectedVersion` enables optimistic concurrency checks (`409 CONFLICT` on mismatch) alongside DB CAS/row locking.
3. Historical `stock_movements` rows cannot be altered or deleted (`BEFORE UPDATE OR DELETE` trigger exception). Any count mistake is resolved by logging a new `STOCK_CORRECTION` movement.
4. Adding a component from the master catalogue with `stockQuantity > 0` logs an `INITIAL_STOCK` movement.
