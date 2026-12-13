# Phase 14 – Shop Profile Fields & Validation Rules

All editable and protected columns live on `public.shops` (`supabase/migrations/0001_phase04_schema_reference.sql`, `0003_phase13_admin_notifications.sql`, and `0004_phase14_shops_storage_membership.sql`).

## 1. Editable Fields (`shopProfileUpdateSchema` in `src/lib/validation/shop.ts`)

| Field | Format & Validation | Storage / UI Purpose |
| --- | --- | --- |
| `name` | String `2..160` chars | Shop display name |
| `legalBusinessName` | Optional string `<= 200` chars | Internal/verification legal name (excluded from public DTO) |
| `description` | Optional text `<= 1500` chars | Storefront bio |
| `contactEmail` | Normalized lowercase email | Public customer support & enquiry email |
| `contactPhone` | 10-digit normalized / E.164 | Direct showroom call button |
| `whatsappNumber` | Strict E.164 (`^\+[1-9]\d{9,14}$`) | WhatsApp Build Enquiry & `"Chat on WhatsApp"` CTA |
| `addressLine1`, `city`, `state`, `pincode` | Trimmed strings + postal validation | Showroom address & city filtering |
| `latitude`, `longitude` | Optional numeric (`-90..90`, `-180..180`) | Optional map coordinates |
| `serviceAreas` | Array `<= 25` area tags | Delivery/pickup regions |
| `fulfillmentModes` | Non-empty array of `LOCAL_PICKUP`, `CITY_DELIVERY`, `PAN_INDIA` | Fulfillment filters on `/shops` |
| `businessHours` | Weekly Mon–Sun `{ open, close, closed }` (`HH:MM`) | Customer operating hours display |
| `whatsappGreeting` | Optional string `<= 300` chars | Optional customer greeting message |

## 2. Restricted Read-Only Governance Fields

- `assertNoShopRestrictedKeys()` and PostgreSQL `guard_shop_approval_columns()` strictly block shop owners/members from altering `id`, `shopId`, `owner_user_id`, `slug`, `approval_status`, `rejection_reason`, `suspension_reason`, `reviewed_by_admin_id`, or `reviewed_at`.
