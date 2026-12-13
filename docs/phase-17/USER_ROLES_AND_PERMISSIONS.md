# Phase 17 User Roles, Access Boundaries & Privacy Controls

## 1. Access Control Summary for Shop Discovery & Selection

| Resource / Action | Public / Guest Visitor | Authenticated `CUSTOMER` | `SHOP_OWNER` (`OWNER`/`MANAGER`/`STAFF`) | `SUPER_ADMIN` |
|---|---|---|---|---|
| Discover Approved Active Shops (`GET /api/v1/shops`, `/shops`) | Allowed (Public fields only) | Allowed (Public fields only) | Public view only | Public view only |
| View Pending / Rejected / Suspended Shop (`GET /api/v1/shops/[slug]`, `/shops/[slug]`) | Denied (`404`) | Denied (`404`) | Own shop via `/shop/dashboard` only | Admin panel (`/admin/shops/[id]`) only |
| Select Approved Shop for Build (`POST /api/v1/shop-selection`) | Allowed (`APPROVED` & active shops only) | Allowed (`APPROVED` & active shops only) | Same public endpoint (`APPROVED` check enforced) | Same public endpoint (`APPROVED` check enforced) |
| Select Pending / Suspended Shop | Denied (`404`) | Denied (`404`) | Denied (`404`) | Denied (`404`) |
| View Customer Component Availability (`GET /api/v1/shops/[slug]/components`) | Allowed (`AVAILABLE`/`LIMITED` public specs) | Allowed (`AVAILABLE`/`LIMITED` public specs) | Public view only | Public view only |
| View Private Shop Financials / Enquiries / Notes | Denied | Denied | Scoped to authorized own `shop_id` (RLS + `assertShopPermission`) | Platform governance scopes only |

## 2. Commercial Price Privacy & Tenant Isolation Verification

- **Strict Field Separation**: Customer-facing shop discovery, profile, selection, and builder services explicitly project safe public fields only (`id`, `slug`, `name`, `description`, `logo_path`, `banner_path`, `contact_phone`, `contact_email`, `whatsapp_number`, `address_line1`, `city`, `state`, `pincode`, `service_areas`, `fulfillment_modes`, `business_hours`).
- **Blocked Sensitive Fields**: `owner_user_id`, `legal_business_name`, `gst_or_reg_no`, `verification_doc_paths`, `rejection_reason`, `suspension_reason`, `info_request_note`, `internal_notes`, `shop_sku`, and all commercial pricing (`shop_component_commercials`) never appear in customer responses or DOM markup.
- **Automated Assertion Guard**: `assertCustomerPricePrivacy()` executes on `listPublicApprovedShops()`, `getPublicShopBySlug()`, `revalidateBuildComponentsAtShop()`, `selectShopForBuild()`, `getPersistedShopSelection()`, and `listShopAvailableComponents()`.
- **Same-Origin CSRF Protection**: All mutating `/api/v1/shop-selection` handlers (`POST`, `PATCH`, `DELETE`) enforce `assertSameOrigin(request)`.
