import { describe, expect, it } from "vitest";
import {
  computeItemUnitCents,
  computeLineTotalCents,
  computeIncludedVatCents,
  computeOrderTotals,
  resolveEffectiveFulfillment,
} from "@/lib/pricing";
import { checkMinimumOrder, findDeliveryZoneForPostcode } from "@/lib/zones";

describe("pricing calculations", () => {
  it("computes unit and line totals in integer EUR cents", () => {
    const unit = computeItemUnitCents(1350, [150, 350, 0]); // Egusi + Pounded Yam + Goat Meat + Medium
    expect(unit).toBe(1850);
    expect(computeLineTotalCents(unit, 3)).toBe(5550);
  });

  it("computes 10% included Spanish IVA cleanly", () => {
    // Gross 1100 cents -> net 1000 cents, VAT included = 100 cents
    expect(computeIncludedVatCents(1100)).toBe(100);
    expect(computeIncludedVatCents(2050)).toBe(186); // 2050 - round(2050/1.1) = 2050 - 1864 = 186
    expect(computeIncludedVatCents(0)).toBe(0);
  });

  it("applies delivery fee in DELIVERY mode when deliveryEnabled is true", () => {
    const totals = computeOrderTotals({
      subtotalCents: 1500,
      deliveryFeeCents: 250,
      fulfillmentType: "DELIVERY",
      deliveryEnabled: true,
    });
    expect(totals.effectiveFulfillmentType).toBe("DELIVERY");
    expect(totals.deliveryFeeCents).toBe(250);
    expect(totals.totalCents).toBe(1750);
    expect(totals.vatIncludedCents).toBe(computeIncludedVatCents(1750));
  });

  it("omits delivery fee in PICKUP mode", () => {
    const totals = computeOrderTotals({
      subtotalCents: 1500,
      deliveryFeeCents: 250,
      fulfillmentType: "PICKUP",
      deliveryEnabled: true,
    });
    expect(totals.effectiveFulfillmentType).toBe("PICKUP");
    expect(totals.deliveryFeeCents).toBe(0);
    expect(totals.totalCents).toBe(1500);
  });

  it("forces PICKUP and zero delivery fee when deliveryEnabled is false", () => {
    expect(resolveEffectiveFulfillment("DELIVERY", false)).toBe("PICKUP");
    const totals = computeOrderTotals({
      subtotalCents: 1150,
      deliveryFeeCents: 250,
      fulfillmentType: "DELIVERY",
      deliveryEnabled: false,
    });
    expect(totals.effectiveFulfillmentType).toBe("PICKUP");
    expect(totals.deliveryFeeCents).toBe(0);
    expect(totals.totalCents).toBe(1150);
  });
});

describe("delivery zones and minimum order", () => {
  const zones = [
    {
      id: "z1",
      name: "Palma Central",
      postcodes: JSON.stringify(["07001", "07008", "07015"]),
      feeCents: 250,
      minOrderCents: 1500,
      estimatedMinutes: 40,
      isActive: true,
    },
  ];

  it("matches valid Palma postcode and normalizes whitespace", () => {
    const res = findDeliveryZoneForPostcode(" 07008 ", zones);
    expect(res.matched).toBe(true);
    expect(res.zone?.feeCents).toBe(250);
  });

  it("rejects out-of-zone or malformed postcodes", () => {
    expect(findDeliveryZoneForPostcode("07999", zones).matched).toBe(false);
    expect(findDeliveryZoneForPostcode("0700", zones).matched).toBe(false);
  });

  it("checks minimum order remaining cents and progress percentage", () => {
    expect(checkMinimumOrder(1150, 1500)).toEqual({
      met: false,
      remainingCents: 350,
      progressPct: 77,
    });
    expect(checkMinimumOrder(1500, 1500)).toEqual({
      met: true,
      remainingCents: 0,
      progressPct: 100,
    });
  });
});

