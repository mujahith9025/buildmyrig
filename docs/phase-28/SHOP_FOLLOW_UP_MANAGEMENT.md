# Phase 28 – Shop Follow-Up Management

## Database Model (`public.enquiry_follow_ups`)

Defined in `supabase/migrations/0015_phase28_followups_reports.sql`:
- `enquiry_id`, `shop_id` (enforcing shop scoping via RLS & service layer)
- `follow_up_type`: `CALL_CUSTOMER`, `WHATSAPP_FOLLOW_UP`, `CHECK_COMPONENT_AVAILABILITY`, `DISCUSS_CONFIGURATION_CHANGES`, `FOLLOW_UP_ON_QUOTATION`, `CONFIRM_CUSTOMER_DECISION`, `OTHER`
- `scheduled_for` (`TIMESTAMPTZ NOT NULL`)
- `priority`: `LOW`, `NORMAL`, `HIGH`, `URGENT`
- `status`: stored as `PENDING`, `COMPLETED`, or `CANCELLED`
- `assigned_to_user_id` (validated against `shop_members` & `shops.owner_user_id`)
- `note`, `outcome_note`, `completed_at`, `completed_by_user_id`, `cancelled_at`, `cancellation_reason`

## Computed Status Rules (`computeEffectiveFollowUpStatus`)

Defined in `src/lib/validation/follow-up.ts`:
- `COMPLETED` -> Completed (only set by an authorized `COMPLETE` action; past-due items are **never** auto-completed)
- `CANCELLED` -> Cancelled (requires documented cancellation reason >= 3 chars)
- `OVERDUE` -> Stored `PENDING` where `scheduled_for < now`
- `DUE_TODAY` -> Stored `PENDING` where `now <= scheduled_for <= endOfToday`
- `PENDING` -> Stored `PENDING` where `scheduled_for > endOfToday`

## Follow-Up Dashboard (`/shop/follow-ups`)

- Summary metrics: Overdue, Due Today, Upcoming, Assigned to Me, Completed, Cancelled.
- Filters: Status (`All`, `Today & Overdue`, `Overdue`, `Due Today`, `Pending`, `Completed`, `Cancelled`), Priority, Assigned Team Member (`All`, `Me`, or member UUID), Scheduled Date, Search.
- Quick Actions: **Open Enquiry**, **Complete** (with optional outcome note), **Reschedule**, **Edit Note**, **Cancel**, and **Check Reminders**.
