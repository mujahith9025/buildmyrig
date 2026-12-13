# Phase 27 – Customer Communication & Data Privacy

## Strict Isolation Boundaries

1. **Cross-Customer Isolation**:
   - Every query in `enquiry.service.ts` (`listCustomerEnquiries`, `queryCustomerEnquiries`, `getCustomerEnquiryDetail`) filters strictly by `eq("customer_id", context.userId)`.
   - Every query in `notification.service.ts` (`listCustomerNotifications`, `markCustomerNotificationRead`, `markAllCustomerNotificationsRead`) filters strictly by `eq("user_id", context.userId)`.
   - Foreign enquiry or notification IDs return `404 NOT_FOUND` rather than revealing existence or metadata.

2. **Shop-Private Data Excluded from Customer Views**:
   - Customers have zero RLS `SELECT` access and zero API access to `enquiry_internal_notes` or `shop_component_commercials`.
   - Customer enquiry activity feeds filter out `CUSTOMER_HIDDEN_ACTIVITY_TYPES` (`SHOP_NOTE_ADDED`, `SHOP_NOTE_EDITED`, `SHOP_NOTE_DELETED`, `SHOP_FOLLOW_UP_UPDATED`, `SHOP_AVAILABILITY_REVALIDATED`, `SHOP_COMMUNICATION_LOGGED`).
   - Shop internal `quotation_ref` and `internal_quote_ref` values are omitted from customer notifications and customer enquiry DTOs.

3. **Commercial Price Privacy**:
   - Every customer API payload returned by `enquiry.service.ts` and `notification.service.ts` passes through `assertCustomerPricePrivacy(...)`, verifying zero price, cost, discount, margin, or subtotal fields appear in customer responses.
