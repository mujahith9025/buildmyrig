# Phase 26 – Status Transition Rules

## State Machine Matrix (`ENQUIRY_STATUS_TRANSITIONS`)

Defined in `src/lib/enquiry/status-transitions.ts`:

| Current Status | Permitted Next Statuses | Role Requirement & Constraints |
| :--- | :--- | :--- |
| `NEW` | `WHATSAPP_INITIATED`, `CONTACTED`, `CANCELLED` | `STAFF` may mark `CONTACTED`; `OWNER`/`MANAGER` required for `CANCELLED` (reason >= 5 chars). |
| `WHATSAPP_INITIATED` | `CONTACTED`, `UNDER_DISCUSSION`, `CANCELLED` | `STAFF` permitted for `CONTACTED` / `UNDER_DISCUSSION`; `OWNER`/`MANAGER` for `CANCELLED`. |
| `CONTACTED` | `UNDER_DISCUSSION`, `QUOTATION_SHARED`, `CANCELLED` | `STAFF` permitted for `UNDER_DISCUSSION`; `OWNER`/`MANAGER` required for `QUOTATION_SHARED` and `CANCELLED`. |
| `UNDER_DISCUSSION` | `QUOTATION_SHARED`, `CANCELLED` | `OWNER` / `MANAGER` (`SHOP_ENQUIRY_STATUS_TERMINAL`). |
| `QUOTATION_SHARED` | `CONFIRMED`, `UNDER_DISCUSSION`, `CANCELLED` | `OWNER` / `MANAGER` (`SHOP_ENQUIRY_STATUS_TERMINAL`). Allows moving back to `UNDER_DISCUSSION` for build revisions. |
| `CONFIRMED` | `COMPLETED`, `CANCELLED` | `OWNER` / `MANAGER` (`SHOP_ENQUIRY_STATUS_TERMINAL`). |
| `COMPLETED` | *None (`[]`)* | Final state; transitions rejected with `400 VALIDATION_ERROR`. |
| `CANCELLED` | `UNDER_DISCUSSION` | Controlled reopening by `OWNER` / `MANAGER` only; mandatory reason >= 5 chars; `STAFF` gets `403 FORBIDDEN`. |

## Role Boundaries

- **Shop `STAFF`**: `getPermittedNextStatusesForRole` restricts `STAFF` to `CONTACTED` and `UNDER_DISCUSSION` (never commercial/terminal states and never reopening `CANCELLED`). Attempting unauthorized transitions returns HTTP `403 FORBIDDEN`.
- **Shop `OWNER` / `MANAGER`**: Full workflow authority including `QUOTATION_SHARED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, and reopening `CANCELLED -> UNDER_DISCUSSION`.

## Rejection Guidance & Error Handling

When `validateEnquiryStatusTransition` / `assertValidEnquiryStatusTransition` rejects a pipeline skip (e.g., `NEW -> COMPLETED`), it throws `AppError("VALIDATION_ERROR", ..., 400)` containing `fromStatus`, `toStatus`, `permittedNextStatuses`, and a clear message listing valid next states so the shop operator cannot bypass required workflow stages.
