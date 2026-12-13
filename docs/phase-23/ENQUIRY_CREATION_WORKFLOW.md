# BuildMyRig – Phase 23 Enquiry Creation Workflow

## 1. End-to-End Customer Submission Sequence

1. **Review Final Summary (`/my-builds/[id]/summary`):** Customer verifies configuration, compatibility/PSU results, contact info, and optional build requirements.
2. **Navigate to Enquiry Submission (`/my-builds/[id]/submit`):** [enquiry-submission-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/enquiry-submission-client.tsx) initializes a stable per-attempt `idempotencyKey` (`enq_<uuid>`) in client state so repeated clicks or network retries never duplicate enquiries.
3. **Submit (`POST /api/v1/enquiries`):**
   - Server verifies CSRF (`assertSameOrigin`), `CUSTOMER` role, sliding-window rate limit (`20` requests / `60s`), commercial-field exclusion (`assertNoCommercialFields`), and anti-spoofing keys (`assertNoClientEnquirySpoofFields`).
   - Checks `(customer_id, idempotency_key)` first and replays cleanly (`200 OK`, `idempotentReplay: true`) if already created.
   - Calls `getFinalBuildSummary()` to re-run build ownership, approved active shop checks, master catalogue & live shop stock validation, Phase 21 compatibility + PSU checks, and contact completeness.
   - Allocates a CSPRNG non-sequential reference code via `generateEnquiryReferenceCode()` (`BMR-ENQ-YYYY-XXXXXX`, retrying up to 5 times on unique constraint `23505`).
   - Runs `create_enquiry_atomic` RPC (creating `enquiries` with status `NEW`, `enquiry_items`, initial `enquiry_status_history`, `enquiry_activities`, updating `pc_builds.build_status = 'SUBMITTED'`, and writing `audit_logs`), plus non-blocking in-app notification to the shop owner.
4. **Confirmation & Detail Page (`/my-enquiries/[id]?submitted=1`):**
   - [enquiry-detail-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/enquiry-detail-client.tsx) displays the unique `enquiryNo`, `NEW` status, shop details, creation timestamp, submitted requirements, frozen component snapshots, and an explicit disclosure that submitting an enquiry does **not** automatically dispatch a WhatsApp message (preparing seamlessly for Phase 24).
5. **Customer Enquiry History (`/my-enquiries`):** Replaces earlier placeholders with real persisted enquiries from `listCustomerEnquiries()`.
