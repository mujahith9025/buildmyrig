import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/errors";
import {
  assertCustomerPricePrivacy,
  findForbiddenCommercialKeys,
} from "@/lib/validation/price-guard";

describe("Commercial price-privacy guard", () => {
  it("allows clean technical specifications and customer enquiry DTOs", () => {
    const customerDto = {
      enquiryId: "ENQ-2026-0001",
      shopName: "Precision Rigs Bengaluru",
      components: [
        { category: "processor", brand: "AMD", model: "Ryzen 7 7800X3D", tdpWatts: 120 },
        { category: "ram", brand: "G.Skill", ddrGeneration: "DDR5", capacityGb: 32 },
      ],
    };

    expect(findForbiddenCommercialKeys(customerDto)).toEqual([]);
    expect(assertCustomerPricePrivacy(customerDto)).toEqual(customerDto);
  });

  it("detects forbidden snake_case and camelCase commercial fields recursively", () => {
    const leakyPayload = {
      buildName: "Workstation",
      items: [
        {
          name: "RTX 4070 Super",
          purchasePrice: 54000,
          nested: { unit_price: 59000 },
        },
      ],
      buildTotal: 150000,
    };

    const violations = findForbiddenCommercialKeys(leakyPayload);
    expect(violations).toContain("root.items[0].purchasePrice");
    expect(violations).toContain("root.items[0].nested.unit_price");
    expect(violations).toContain("root.buildTotal");

    expect(() => assertCustomerPricePrivacy(leakyPayload)).toThrow(AppError);
  });
});
