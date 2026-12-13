# BuildMyRig – Phase 23 Commercial & Customer Data Privacy

## 1. Zero Commercial Pricing Exposure

- Database tables introduced in [0010_phase23_enquiries.sql](file:///d:/My%20Project/BuildMyRig/supabase/migrations/0010_phase23_enquiries.sql) (`enquiries`, `enquiry_items`, `enquiry_status_history`, `enquiry_activities`) contain **zero** price, cost, margin, discount, quotation, or total columns.
- `assertNoCommercialFields()` rejects client requests containing commercial pricing keys (`purchase_price_paise`, `internal_selling_price_paise`, `profit_margin`, etc.) with HTTP `400`, and scans `configuration_snapshot` and `customer_contact_snapshot` prior to database persistence.
- `assertCustomerPricePrivacy()` wraps `createCustomerEnquiry()`, `listCustomerEnquiries()`, and `getCustomerEnquiryDetail()` return DTOs.

## 2. Customer Contact & Snapshot Privacy

- Customer profile contact details (`fullName`, `phone`, `email`, `city`, `pincode`) are frozen inside `customer_contact_snapshot` exclusively for the authenticated customer and the single target approved shop receiving the enquiry.
- Internal shop owner staff notes remain isolated outside customer-facing DTOs and endpoints.

## 3. Honest Communication Boundaries

- Both API (`whatsappNotice`) and UI (`/my-enquiries/[id]`) explicitly state that creating a `NEW` enquiry does **not** automatically send a WhatsApp message or deliver shop confirmation—direct WhatsApp handoff is deferred to Phase 24.
