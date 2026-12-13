# BuildMyRig – Phase 22 Build Submission Readiness & Validation Rules

Implemented in [src/services/build-summary.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/build-summary.service.ts).

## 1. Five Authoritative Readiness States

| Status Enum (`BuildSubmissionReadinessStatus`) | UI Label | Condition | `canPrepareSnapshot` |
| --- | --- | --- | --- |
| `DRAFT` | Draft | `0` components currently attached to build | `false` |
| `INCOMPLETE_CONFIGURATION` | Incomplete Configuration | Missing one or more required core slots (`Processor`, `Motherboard`, `RAM`, `Storage`, `PSU`, `Cabinet`) | `false` |
| `COMPATIBILITY_ISSUES_FOUND` | Compatibility Issues Found | Core slots populated, but `blockingErrors.length > 0` (shop suspended/missing, deleted/unavailable parts, hard hardware conflicts, or missing contact details) | `false` |
| `MANUAL_REVIEW_REQUIRED` | Manual Review Required | Zero `blockingErrors`, but one or more `NEEDS_REVIEW` compatibility findings, missing catalogue specs, or purpose/display advisories exist | `true` (requires `acknowledgeManualReview: true`) |
| `READY_FOR_ENQUIRY` | Ready for Enquiry | Zero blocking errors, zero unresolved compatibility/review flags, active shop, all stock verified, contact complete | `true` |

## 2. Server-Side 12-Point Validation Breakdown

Before allowing snapshot preparation, `getFinalBuildSummary()` & `saveRequirementsAndPrepareSnapshot()` verify:
1. Authenticated `CUSTOMER` session via `requireRole(["CUSTOMER"])` / `requirePageAccess(["CUSTOMER"])`.
2. Build existence and ownership (`customer_id === context.userId`, `deleted_at IS NULL`).
3. Build ID UUID format validation (`uuidSchema`).
4. Selected shop exists, `approval_status === "APPROVED"`, `is_active === true`, `deleted_at === null`.
5. Component master existence & approval (preserves deleted/archived parts with `COMPONENT_DELETED_OR_UNAPPROVED` blocking error rather than silently replacing them).
6. Shop-specific inventory stock check (`AVAILABLE` or `LIMITED`; otherwise `COMPONENT_UNAVAILABLE_AT_SHOP` blocking error).
7. Component quantities & duplicate constraints enforced cleanly.
8. Required component category completeness (`evaluateHardwareCompatibility().progress.isCoreComplete`).
9. Live Phase 21 hardware compatibility rule checks (`INCOMPATIBLE` -> blocking error).
10. Missing technical specifications & BIOS/frequency advisories (`NEEDS_REVIEW` -> `manualReviewItems`).
11. Customer requirements validation (`customerRequirementsSchema` + commercial privacy check).
12. Customer contact completeness (`fullName` ≥ 2 chars, valid E.164/10-digit Indian phone, valid email).

## 3. Concurrent Edit & Network Recovery Guards

- **Optimistic Concurrency Check:** Submitting `expectedVersion` rejects stale browser tabs cleanly with HTTP `409 CONFLICT` so parallel sessions never overwrite each other silently.
- **Network Interruptions:** Client form state retains unsaved requirement notes and shows a clear retry prompt on network errors.
