import { describe, expect, it, vi } from "vitest";
import {
  computeOrderExpiryDate,
  formatNextOrderNumber,
  priceAndValidateItemsServerSide,
} from "@/lib/orders";
import { CheckoutFormSchema } from "@/lib/checkout-schema";
import type { MenuItemDto } from "@/lib/menu-types";

const MENU_FIXTURE: MenuItemDto[] = [
  {
    id: "item-jollof",
    slug: "jollof-rice",
    categoryId: "cat-1",
    categorySlug: "rice-dishes",
    categoryName: "Rice Dishes",
    name: "Jollof Rice",
    description: "Smoky party rice",
    priceCents: 1150,
    imageUrl: null,
    isAvailable: true,
    isFeatured: true,
    isPopular: true,
    isSwallowMeal: false,
    allergens: ["celery"],
    allergensUnverified: true,
    dietaryTags: ["vegetarian"],
    spiceLevel: "MEDIUM",
    optionGroups: [],
  },
  {
    id: "item-egusi",
    slug: "egusi-soup",
    categoryId: "cat-2",
    categorySlug: "swallow-and-soups",
    categoryName: "Swallow & Soups",
    name: "Egusi Soup",
    description: "Melon seed soup",
    priceCents: 1350,
    imageUrl: null,
    isAvailable: true,
    isFeatured: true,
    isPopular: true,
    isSwallowMeal: true,
    allergens: ["fish"],
    allergensUnverified: true,
    dietaryTags: ["spicy"],
    spiceLevel: "MEDIUM",
    optionGroups: [
      {
        id: "grp-swallow",
        slug: "choose-your-swallow",
        name: "Choose your swallow",
        description: null,
        type: "SINGLE",
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        isSwallowGroup: true,
        options: [
          {
            id: "opt-yam",
            name: "Pounded Yam",
            description: "Smooth",
            priceDeltaCents: 150,
            isDefault: false,
            isAvailable: true,
            sortOrder: 1,
          },
        ],
      },
    ],
  },
];

describe("order numbers and 30-minute expiry", () => {
  it("generates sequential TRZ order numbers starting at TRZ-1001", () => {
    expect(formatNextOrderNumber(null)).toBe("TRZ-1001");
    expect(formatNextOrderNumber("TRZ-1001")).toBe("TRZ-1002");
    expect(formatNextOrderNumber("TRZ-1099")).toBe("TRZ-1100");
  });

  it("computes expiry exactly 30 minutes after creation", () => {
    const created = new Date("2026-12-01T20:00:00.000Z");
    const expires = computeOrderExpiryDate(created);
    expect(expires.getTime() - created.getTime()).toBe(30 * 60_000);
  });
});

describe("server-authoritative item pricing and validation", () => {
  it("recomputes real dish and option prices server-side", () => {
    const res = priceAndValidateItemsServerSide(
      [
        { menuItemId: "item-jollof", quantity: 2, selectedOptionIds: [] },
        {
          menuItemId: "item-egusi",
          quantity: 1,
          selectedOptionIds: ["opt-yam"],
          customerNote: "Extra hot",
        },
      ],
      MENU_FIXTURE
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.subtotalCents).toBe(2 * 1150 + (1350 + 150));
      expect(res.lines[1].unitPriceCentsSnapshot).toBe(1500);
    }
  });

  it("rejects swallow soup missing required swallow option", () => {
    const res = priceAndValidateItemsServerSide(
      [{ menuItemId: "item-egusi", quantity: 1, selectedOptionIds: [] }],
      MENU_FIXTURE
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("INVALID_OPTIONS");
    }
  });

  it("rejects sold-out dishes cleanly", () => {
    const soldOut = [{ ...MENU_FIXTURE[0], isAvailable: false }];
    const res = priceAndValidateItemsServerSide(
      [{ menuItemId: "item-jollof", quantity: 1, selectedOptionIds: [] }],
      soldOut
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("ITEM_UNAVAILABLE");
      expect(res.status).toBe(409);
    }
  });
});

describe("checkout form validation", () => {
  it("accepts Spanish +34 and local phone numbers and requires address in DELIVERY mode", () => {
    const validPickup = CheckoutFormSchema.safeParse({
      fulfillmentType: "PICKUP",
      timingMode: "ASAP",
      customerName: "Amaka Okafor",
      customerPhone: "+34 631 611 759",
      customerEmail: "amaka@example.com",
      paymentMethod: "BIZUM",
      rememberDetails: true,
      acceptTerms: true,
    });
    expect(validPickup.success).toBe(true);

    const invalidDelivery = CheckoutFormSchema.safeParse({
      fulfillmentType: "DELIVERY",
      timingMode: "ASAP",
      customerName: "Amaka Okafor",
      customerPhone: "631611759",
      customerEmail: "amaka@example.com",
      deliveryPostcode: "07008",
      deliveryAddress: "",
      paymentMethod: "CARD",
      rememberDetails: true,
      acceptTerms: true,
    });
    expect(invalidDelivery.success).toBe(false);
  });
});

describe("webhook idempotency guard", () => {
  it("ignores duplicate webhook calls after PAID without re-transitioning", async () => {
    vi.resetModules();
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce({
        id: "ord_1",
        paymentStatus: "PENDING",
        paymentEventId: null,
        expiresAt: new Date(Date.now() + 600_000),
      })
      .mockResolvedValueOnce({
        id: "ord_1",
        paymentStatus: "PAID",
        paymentEventId: "evt_1",
        expiresAt: new Date(Date.now() + 600_000),
      });

    vi.doMock("@/lib/db", () => ({
      prisma: {
        order: {
          updateMany,
          findUnique,
        },
      },
    }));

    const { applyPaymentWebhookOutcome } = await import("@/lib/orders");
    const first = await applyPaymentWebhookOutcome({
      orderId: "ord_1",
      outcome: "PAID",
      provider: "MOCK",
      providerRef: "mock_ref_1",
      eventId: "evt_1",
    });
    const second = await applyPaymentWebhookOutcome({
      orderId: "ord_1",
      outcome: "PAID",
      provider: "MOCK",
      providerRef: "mock_ref_1",
      eventId: "evt_1",
    });

    expect(first).toEqual({ ok: true, alreadyProcessed: false, paymentStatus: "PAID" });
    expect(second).toEqual({ ok: true, alreadyProcessed: true, paymentStatus: "PAID" });
    // updateMany called twice for expireStaleOrders + once for PAID transition = 3, never a second PAID update
    expect(updateMany).toHaveBeenCalledTimes(3);
    vi.doUnmock("@/lib/db");
  });
});

