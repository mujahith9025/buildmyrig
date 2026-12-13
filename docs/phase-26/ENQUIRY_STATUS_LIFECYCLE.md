# Phase 26 – Enquiry Status Lifecycle

## Approved 8-State Workflow

BuildMyRig uses the single canonical `enquiry_status` PostgreSQL enum defined in Phase 04 and refined in `src/lib/enquiry/status-transitions.ts`:

| Order | Enum Value | UI Label | Description |
| :--- | :--- | :--- | :--- |
| 1 | `NEW` | New | Customer validated and submitted the enquiry snapshot. |
| 2 | `WHATSAPP_INITIATED` | WhatsApp Initiated | Customer opened the WhatsApp Click-to-Chat link (does **not** verify delivery). |
| 3 | `CONTACTED` | Contacted | Shop team logged outbound contact or customer reached out. |
| 4 | `UNDER_DISCUSSION` | Under Discussion | Shop and customer are actively discussing configuration, stock, or revisions. |
| 5 | `QUOTATION_SHARED` | Quotation Shared | Shop shared an external quotation directly with the customer (optional non-monetary `quotationRef`). |
| 6 | `CONFIRMED` | Confirmed | Customer confirmed the PC build configuration with the shop. |
| 7 | `COMPLETED` | Completed | Final terminal fulfillment state; no further transitions permitted. |
| 8 | `CANCELLED` | Cancelled | Permanently preserved cancelled enquiry; supports controlled reopening back to `UNDER_DISCUSSION`. |

## Database Lifecycle & Optimistic Concurrency Columns

Added in `supabase/migrations/0013_phase26_enquiry_lifecycle.sql`:

- `version` (`INT NOT NULL DEFAULT 1`, `CHECK (version >= 1)`): Incremented atomically on each status change for optimistic concurrency locking (`expectedVersion` -> `409 CONFLICT` on stale writes).
- `quotation_shared_at`, `quotation_shared_by`, `quotation_ref` (`VARCHAR(80)`): External quote metadata without storing or exposing commercial pricing.
- `confirmed_at`, `confirmed_by`, `completed_at`, `completed_by`: Finalization audit markers.
- `cancelled_at`, `cancelled_by`, `cancellation_reason` (`VARCHAR(255)`): Preserves cancelled enquiries in place (`deleted_at` remains untouched).
- `reopened_at`, `reopened_by`, `reopen_reason` (`VARCHAR(255)`): Records controlled reopening from `CANCELLED` back to `UNDER_DISCUSSION`.

## Transactional Execution

Status updates execute through the PostgreSQL `transition_shop_enquiry_atomic(...)` RPC (`SECURITY DEFINER`, row lock via `FOR UPDATE`, version check, atomic update + `enquiry_status_history` + `enquiry_activities` + `audit_logs`), with a matching checked fallback when running against mock database doubles in unit tests.
