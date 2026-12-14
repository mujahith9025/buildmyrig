# Commercial Privacy, Pricing Protection & Business Rules Audit

## Zero Public Pricing Guard (`src/lib/validation/price-guard.ts`)
- **Automated Recursive Guard:** `findForbiddenCommercialKeys()` and `assertCustomerPricePrivacy()` inspect payloads recursively across `20` forbidden normalized keys (`price`, `unit_price`, `cost_price`, `purchase_price`, `purchase_price_paise`, `selling_price`, `internal_selling_price_paise`, `mrp`, `profit_margin`, `margin`, `target_margin_bps`, `discount`, `quotation`, `quote_amount`, `internal_quote_ref`, `total_price`, `build_total`, `subtotal`, `tax_amount`).
- **Database Isolation:** Commercial shop pricing is segregated into a dedicated `shop_component_commercials` table with shop-restricted RLS.
- **Runtime API & UI Verification (`tests/e2e/phase7-production-qa.spec.ts` + `phase6-portals-qa.spec.ts` + `phase14/15/18`):**
  - Live HTTP GET verification confirmed `findForbiddenCommercialKeys(payload) === []` across `/api/v1/health`, `/api/v1/categories`, `/api/v1/shops`, `/api/v1/components`, and `/api/v1/search?q=ryzen`.
  - Rendered DOM innerText checks across `/`, `/shops`, `/components`, `/builder`, `/visualizer`, and `/search` contain `0` currency/pricing tokens (`₹`, `INR`, `Rs.`, `$` amounts).

## Compatibility Engine, PSU Calculator & Workflows
- **Rule-Based Hardware Compatibility & PSU Sizing:** Covered cleanly by unit suites `tests/unit/phase21-compatibility.test.ts` (`7` tests) and `tests/unit/phase19-builder.test.ts` (`4` tests), verifying `COMPATIBLE`, `INCOMPATIBLE`, and `NEEDS_REVIEW` tri-state outcomes across CPU/motherboard socket, DDR memory generation, GPU length vs cabinet clearance, CPU cooler height, PSU wattage headroom, and storage/M.2 slot checks.
- **Enquiry Lifecycle & WhatsApp Handoff:** Covered by `phase23-enquiry.test.ts` (`3` tests), `phase24-whatsapp.test.ts` (`3` tests), `phase25-shop-inbox.test.ts` (`2` tests), and `phase26-enquiry-lifecycle.test.ts` (`5` tests) ensuring WhatsApp Click-to-Chat launch logs click initiation without prematurely spoofing delivery/contacted state, and transition state machines block invalid status jumps.
