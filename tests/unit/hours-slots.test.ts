import { describe, expect, it } from "vitest";
import {
  evaluateStoreStatus,
  generateAvailableSlots,
  madridLocalToDate,
  type OpeningRangeRecord,
} from "@/lib/hours";

const DAILY_MIDNIGHT_HOURS: OpeningRangeRecord[] = Array.from({ length: 7 }, (_, d) => ({
  dayOfWeek: d,
  rangeIndex: 0,
  openTime: "11:00",
  closeTime: "00:00",
  isClosed: false,
}));

const LATE_AFTER_MIDNIGHT_HOURS: OpeningRangeRecord[] = Array.from({ length: 7 }, (_, d) => ({
  dayOfWeek: d,
  rangeIndex: 0,
  openTime: "11:00",
  closeTime: "01:30",
  isClosed: false,
}));

describe("opening hours and midnight rollover (Europe/Madrid)", () => {
  it("reports Open until midnight at 22:15 Madrid time and allows ASAP", () => {
    const now = madridLocalToDate(2026, 12, 1, 22, 15);
    const status = evaluateStoreStatus({
      now,
      ranges: DAILY_MIDNIGHT_HOURS,
      prepTimeMinutes: 25,
      deliveryExtraMinutes: 20,
      deliveryCutoffMinutes: 30,
      pickupCutoffMinutes: 30,
      orderingEnabled: true,
    });

    expect(status.isOpenNow).toBe(true);
    expect(status.canAcceptAsapDelivery).toBe(true);
    expect(status.canAcceptAsapPickup).toBe(true);
    expect(status.sublineText).toBe("Open until midnight");
  });

  it("enforces separate delivery and pickup cutoffs before midnight", () => {
    // 23:25 -> 35 minutes left before 00:00 midnight
    const now = madridLocalToDate(2026, 12, 1, 23, 25);
    const status = evaluateStoreStatus({
      now,
      ranges: DAILY_MIDNIGHT_HOURS,
      prepTimeMinutes: 25,
      deliveryExtraMinutes: 20,
      deliveryCutoffMinutes: 45, // closed for delivery ASAP
      pickupCutoffMinutes: 20, // still open for pickup ASAP
      orderingEnabled: true,
    });

    expect(status.isOpenNow).toBe(true);
    expect(status.canAcceptAsapDelivery).toBe(false);
    expect(status.canAcceptAsapPickup).toBe(true);
    expect(status.sublineText).toContain("Pickup ASAP only");
  });

  it("reports Closed and Opens today at 11:00 at 09:15 Madrid time", () => {
    const now = madridLocalToDate(2026, 12, 1, 9, 15);
    const status = evaluateStoreStatus({
      now,
      ranges: DAILY_MIDNIGHT_HOURS,
      prepTimeMinutes: 25,
      deliveryExtraMinutes: 20,
      deliveryCutoffMinutes: 30,
      pickupCutoffMinutes: 30,
      orderingEnabled: true,
    });

    expect(status.isOpenNow).toBe(false);
    expect(status.canAcceptAsapDelivery).toBe(false);
    expect(status.canAcceptAsapPickup).toBe(false);
    expect(status.nextOpeningLabel).toBe("Opens today at 11:00");
  });

  it("handles after-midnight service window at 00:15 when close is 01:30", () => {
    const now = madridLocalToDate(2026, 12, 2, 0, 15);
    const status = evaluateStoreStatus({
      now,
      ranges: LATE_AFTER_MIDNIGHT_HOURS,
      prepTimeMinutes: 25,
      deliveryExtraMinutes: 20,
      deliveryCutoffMinutes: 30,
      pickupCutoffMinutes: 30,
      orderingEnabled: true,
    });

    expect(status.isOpenNow).toBe(true);
    expect(status.canAcceptAsapPickup).toBe(true);

    const pickupSlots = generateAvailableSlots(
      {
        now,
        ranges: LATE_AFTER_MIDNIGHT_HOURS,
        prepTimeMinutes: 25,
        deliveryExtraMinutes: 20,
        deliveryCutoffMinutes: 30,
        pickupCutoffMinutes: 30,
        orderingEnabled: true,
      },
      "PICKUP"
    );
    // 00:15 + 25m = 00:40 -> rounds up to 00:45; last slot = 01:30 - 30m = 01:00
    expect(pickupSlots[0]).toMatchObject({ dayLabel: "Today", label: "00:45" });
    expect(pickupSlots[1]).toMatchObject({ dayLabel: "Today", label: "01:00" });
  });

  it("generates Today and Tomorrow 15-min slots when closed before 11:00", () => {
    const now = madridLocalToDate(2026, 12, 1, 8, 10);
    const input = {
      now,
      ranges: DAILY_MIDNIGHT_HOURS,
      prepTimeMinutes: 25,
      deliveryExtraMinutes: 20,
      deliveryCutoffMinutes: 30,
      pickupCutoffMinutes: 30,
      orderingEnabled: true,
    };

    const pickupSlots = generateAvailableSlots(input, "PICKUP");
    // Opens 11:00 + 25m prep -> 11:30 first slot, 23:30 last slot
    expect(pickupSlots[0]).toMatchObject({ dayLabel: "Today", label: "11:30" });
    const todayPickup = pickupSlots.filter((s) => s.dayLabel === "Today");
    expect(todayPickup.at(-1)?.label).toBe("23:30");

    const deliverySlots = generateAvailableSlots(input, "DELIVERY");
    // Opens 11:00 + 25m + 20m -> 11:45 first slot
    expect(deliverySlots[0]).toMatchObject({ dayLabel: "Today", label: "11:45" });
  });

  it("returns empty slots when orderingEnabled is false", () => {
    const now = madridLocalToDate(2026, 12, 1, 14, 0);
    const slots = generateAvailableSlots(
      {
        now,
        ranges: DAILY_MIDNIGHT_HOURS,
        prepTimeMinutes: 25,
        deliveryExtraMinutes: 20,
        deliveryCutoffMinutes: 30,
        pickupCutoffMinutes: 30,
        orderingEnabled: false,
      },
      "PICKUP"
    );
    expect(slots).toEqual([]);
  });
});

