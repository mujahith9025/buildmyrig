# Phase 29 – Shop Performance Analytics

## Purpose

Gives Super Admins operational visibility into shop responsiveness, follow-up execution, and enquiry conversion across approved and onboarding shops without assuming raw enquiry volume equals conversion success.

## Metrics Computed per Shop (`AdminShopPerformanceRowDto`)

- **Identity & Status**: `shopName`, `city`, `state`, `approvalStatus` (`APPROVED`, `PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`), `isActive` (storefront visibility), `registrationDate`, `lastActivityAt`.
- **Enquiry Breakdown (within selected UTC window)**:
  - `totalEnquiries`, `newCount`, `contactedCount` (all enquiries reaching `CONTACTED` or later), `confirmedCount`, `completedCount`, `cancelledCount`, and `conversionRatePct`.
- **Follow-Up Execution (within selected UTC window)**:
  - `followUpTotal`, `followUpCompleted`, `followUpPendingOrOverdue`, and `followUpCompletionPct`.

## Super Admin Filtering Controls

- Search by Shop Name / City / State (`q`)
- Approval Status (`approval`: All, Approved, Pending Approval, Suspended, Rejected)
- Storefront Operational Status (`activityState`: All, Active, Inactive)
- City (`city`: populated dynamically from registered shop cities)
- Enquiry Volume (`hasEnquiries`: All, With Enquiries, No Enquiries)
