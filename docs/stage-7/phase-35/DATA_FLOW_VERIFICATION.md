# BuildMyRig – Cross-Module Data Flow Verification

## Verified End-to-End Flows

1. **Vendor Approval -> Public Discovery -> Stock Synchronization -> Builder & Search**
   - When Super Admin approves a shop (`reviewShopApplication`), `invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.SHOPS)` clears stale `search:public:suggest:*` entries immediately.
   - When the shop enables an approved component (`shop_components` with `is_enabled = true`, `approval_status = 'APPROVED'`, `availability_status IN ('AVAILABLE', 'LIMITED')`), `listPublicApprovedShops`, `listShopAvailableComponents`, `searchPlatform`, and `pc-builder-workspace` immediately reflect the live availability status without leaking `shop_component_commercials` prices or margins.

2. **PC Build -> Compatibility -> Enquiry -> Shop Customers -> Follow-Ups**
   - `hydrateBuilderWorkspace` reads canonical `components` + `component_categories` + selected shop availability and runs `evaluateBuilderConfiguration`.
   - Saving a build and submitting an enquiry stores `enquiry_items` snapshots linked to the customer and shop.
   - `listShopCustomersForOwner` (`/shop/customers`) aggregates customer records directly from `enquiries WHERE shop_id = context.shopId`, shows follow-up counts from `enquiry_follow_ups`, links to `/shop/enquiries/[latestEnquiryId]`, and gates email/phone strictly via `SHOP_ENQUIRY_CUSTOMER_PII_VIEW`.

3. **Completed Enquiry -> Review Moderation -> Public Rating & Search Sync**
   - Completing an enquiry (`status = 'COMPLETED'`) unlocks customer review submission (`submitCustomerReview`).
   - Super Admin publication (`moderateReviewAsAdmin`) invalidates `PUBLIC_CACHE_TAGS.REVIEWS` and `PUBLIC_CACHE_TAGS.SHOPS`, immediately updating `getPublicShopBySlug` (`ratingSummary`) and `ShopPublicReviews` while excluding unapproved/hidden reviews and private moderation notes.

4. **Verified by Unit Integration Test (`tests/unit/phase35-platform-integration.test.ts`)**
   - Automated unit test exercises the unified shop -> stock -> customer -> review -> moderation -> cache invalidation -> search -> PII-masking flow cleanly.
