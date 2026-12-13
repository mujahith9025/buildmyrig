# BuildMyRig – Customer Review System

## Overview

Phase 33 implements an authentic, moderated customer review and shop reputation system for BuildMyRig across Customer, Shop Owner, and Super Admin portals without exposing confidential customer PII or commercial pricing fields.

## Key User Flows

1. **Customer Review Submission (`/my-enquiries/[id]`)**
   - Customers inspect their enquiry detail page. When an enquiry reaches `COMPLETED`, `CustomerEnquiryReviewCard` renders an interactive mobile-first rating form.
   - Required fields: `overallRating` (`1`–`5` stars) and `reviewText` (`10`–`2000` characters).
   - Optional fields: `title` (`<=140` chars) and four category sub-ratings (`communicationRating`, `availabilityRating`, `serviceRating`, `enquiryHandlingRating`).
   - Submitted reviews enter `PENDING_MODERATION` (or `FLAGGED` if abuse/velocity heuristics trigger) so Super Admin moderation verifies public suitability before publication.
   - Customers may edit their `PENDING_MODERATION` or `PUBLISHED` review up to 3 times (`edit_count < 3`), which cleanly resets status to `PENDING_MODERATION` (or `FLAGGED`) for re-verification.
   - Customers whose reviews are `REJECTED` or `HIDDEN` may submit a moderation reconsideration request without seeing private internal moderator notes.

2. **Public Shop Profiles & Directory (`/shops`, `/shops/[slug]`)**
   - `/shops` displays approved shop cards with verified published average ratings and published review counts (`ratingSummary`).
   - `/shops/[slug]` renders `<ShopPublicReviews />` with overall average rating, 5-to-1 star distribution bars, optional sub-rating averages, Verified Enquiry badges, masked customer names (`maskReviewerName`, e.g., `Aarav V.`), sort controls, and official shop responses.

3. **Schema & Data Isolation (`0019_phase33_shop_reviews.sql`)**
   - `public.shop_reviews` (1:1 unique `enquiry_id`, DB trigger `guard_shop_review_eligibility` validating customer ownership, shop match, and `COMPLETED` enquiry status).
   - `public.shop_review_responses` (1:1 unique `review_id` scoped to the reviewed shop).
   - `public.shop_review_reports` (abuse flags submitted by shop owners and reconsideration requests from customers).
