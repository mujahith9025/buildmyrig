# Shop Availability & Stock Status Model

## 1. Separation of Concerns

BuildMyRig separates three distinct lifecycle flags:
1. **Master Catalogue Activation (`components.approval_status`, `components.is_active`)**: Managed exclusively by Super Admins.
2. **Shop Operational Status (`shops.approval_status`, `shops.is_active`)**: Governs whether the storefront can operate on BuildMyRig.
3. **Shop Inventory Availability (`shop_components.availability_status`, `shop_components.stock_status`, `shop_components.is_enabled`)**: Managed independently per shop.

A processor can remain `APPROVED` and `is_active = true` in the central catalogue while being `OUT_OF_STOCK` at Shop A and `AVAILABLE` at Shop B.

## 2. Supported Availability States (`shop_item_availability`)

| Availability Status | Customer Visibility (Default) | Operational Meaning |
|---|---|---|
| `AVAILABLE` | Visible (`Available`) | Ready for build selection and enquiry at this shop. |
| `LIMITED` | Visible (`Limited Stock`) | Available in constrained quantities; shop recommends confirmation. |
| `OUT_OF_STOCK` | Hidden by default | Temporarily depleted; never presented as `Available`. |
| `TEMPORARILY_UNAVAILABLE` | Hidden | Paused by shop or deactivated via safe remove. |
| `DISCONTINUED` | Hidden & `is_enabled = false` | Permanently retired from shop listings while preserving FK/build history. |

## 3. Supported Stock Statuses (`shop_stock_status`)

- `IN_STOCK`
- `LOW_STOCK`
- `ON_ORDER`
- `OUT_OF_STOCK`

## 4. State Transition & Consistency Guard (`validateInventoryStateConsistency`)

- `AVAILABLE` or `LIMITED` combined with `stock_status = 'OUT_OF_STOCK'` is rejected with `400 VALIDATION_ERROR`.
- `DISCONTINUED` automatically enforces `is_enabled = false` and `stock_status = 'OUT_OF_STOCK'`.
- Safe deactivation (`DELETE /api/v1/shop/inventory/[id]`) sets `is_enabled = false` and `availability_status = 'TEMPORARILY_UNAVAILABLE'`, writing `SHOP_INVENTORY_DEACTIVATED` to `public.audit_logs`.
