# Phase 39 – Concurrency Test Results

**Project:** BuildMyRig  
**Test Suite:** `tests/unit/phase39-reliability-concurrency.test.ts`  
**Execution Mode:** Non-production in-memory async-interleaved `SupabaseClient<Database>` simulation inside Vitest (`await Promise.resolve()` yield on each query to force interleaved task scheduling).  
**Observed Result:** **5/5 Phase 39 reliability & concurrency checks PASSED** (part of `29/29` test files, `120/120` tests passing).

---

## 1. Concurrency Scenarios Verified

| Test ID | Scenario Under Test | Execution Pattern | Expected Guarantee | Observed Result |
| :--- | :--- | :--- | :--- | :--- |
| `REL-CONC-01` | Simultaneous multi-role platform searches (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`) | `Promise.all` across 24 parallel `searchPlatform()` queries | All complete cleanly without state cross-talk, tenant leaks, or forbidden commercial price keys (`findForbiddenCommercialKeys === []`). | **PASSED** (`24/24` resolved cleanly, `totalCount > 0`, `0` price leaks) |
| `REL-CONC-02` | Simultaneous stock reduction from two shop sessions sharing stale `expectedVersion: 1` | `Promise.allSettled` on `adjustShopStockQuantity()` | Optimistic CAS check lets exactly **1** update win (`version: 2`, `stock_quantity: 5`, `1` movement ledger row) and rejects the stale competitor with `AppError("CONFLICT", ..., 409)`. | **PASSED** (`1` fulfilled, `1` rejected `CONFLICT`) |
| `REL-CONC-03` | Double-submit / network retry of enquiry creation with identical `idempotencyKey` | Concurrent `Promise.all` calls to `createCustomerEnquiry()` forcing unique `23505` collision handling | Exactly **1** row inserted in `enquiries`, identical `enquiry.id` returned to both callers, `idempotentReplay: true` returned on duplicate, zero prices exposed. | **PASSED** (`1` enquiry row, `0` duplicates, `0` price leaks) |
| `REL-CONC-04` | Independent customers saving builds concurrently (`CUST_A` and `CUST_B`) | Concurrent `Promise.all` calls to `saveCustomerBuild()` | Distinct `build.id` per customer, exact `customer_id` isolation, RAM quantities (`1` vs `2`) preserved accurately. | **PASSED** (`2` isolated `pc_builds` rows) |

---

## 2. Boundary Conditions & Production Notes

- **Optimistic Version CAS Behavior on Client UIs:** When a concurrent `CONFLICT` (`409`) occurs in `shop-stock.service.ts` or `transition_shop_enquiry_atomic`, the backend refuses stale overwrites and informs the caller to refresh and retry.
- **Unverified Against Live Postgres Locks:** Real PostgreSQL `FOR UPDATE` row-lock contention wait times and deadlock probabilities under 100+ RPS bursts cannot be measured without a live staging PostgreSQL instance and should be benchmarked on staging if high-frequency bulk imports run concurrently with warehouse stock fulfillment.
