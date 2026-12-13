# Phase 20 User Roles, Ownership & Data Isolation Rules

## 1. Customer Ownership Isolation

- Every build API derives customer identity exclusively from the verified server session (`requireRole(["CUSTOMER"])` -> `context.userId`), never trusting client-supplied identity fields.
- `assertNoClientBuildSpoofFields()` rejects requests containing `customerId`, `customer_id`, `userId`, `user_id`, `ownerId`, `owner_id`, `version`, `workflowStatus`, `workflow_status`, `compatibilityStatus`, or `compatibility_status` with `403 FORBIDDEN`.
- Attempting to read, edit, rename, duplicate, or delete another customer's build UUID returns `404 NOT_FOUND` (preventing build existence enumeration).
- Database RLS policies (`pc_builds_customer_own`, `pc_build_items_customer_own`) independently enforce `customer_id = auth.uid()`.

## 2. Multi-Vendor & Non-Customer Boundaries

- `SHOP_OWNER` and `SUPER_ADMIN` accounts cannot invoke `/api/v1/builder/builds*` (`403 FORBIDDEN`).
- Shop owners cannot view another shop's private builds or inspect unsubmitted customer draft builds in `pc_builds`.
- Customers may hold separate builds linked to different approved shops (`shop_id` preserved per build). Editing a build preserves its associated shop unless the customer explicitly revalidates components under a newly selected shop.

## 3. Commercial Data Privacy

- All responses (`SavedBuildListItemDto`, `SavedBuildDetailDto`, `HydratedBuilderWorkspaceDto`, rename response) run through `assertCustomerPricePrivacy()`.
- `tests/unit/phase20-build-management.test.ts` verifies zero commercial keys leak across saved builds, duplicated copies, and snapshots.
