import { describe, expect, it } from "vitest";
import {
  buildCartLineMergeKey,
  validateOptionSelections,
  reconcileCartWithMenu,
} from "@/lib/pricing";
import type { MenuItemDto, MenuOptionGroupDto } from "@/lib/menu-types";

const SWALLOW_GROUP: MenuOptionGroupDto = {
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
    { id: "opt-eba", name: "Eba", description: "Cassava", priceDeltaCents: 0, isDefault: false, isAvailable: true, sortOrder: 1 },
    { id: "opt-yam", name: "Pounded Yam", description: "Smooth", priceDeltaCents: 150, isDefault: false, isAvailable: true, sortOrder: 2 },
  ],
};

const EXTRAS_GROUP: MenuOptionGroupDto = {
  id: "grp-extras",
  slug: "extras",
  name: "Extras",
  description: null,
  type: "MULTIPLE",
  isRequired: false,
  minSelect: 0,
  maxSelect: 2,
  isSwallowGroup: false,
  options: [
    { id: "opt-dodo", name: "Fried Plantain", description: null, priceDeltaCents: 300, isDefault: false, isAvailable: true, sortOrder: 1 },
    { id: "opt-stew", name: "Extra Stew", description: null, priceDeltaCents: 200, isDefault: false, isAvailable: true, sortOrder: 2 },
    { id: "opt-meat", name: "Extra Protein", description: null, priceDeltaCents: 350, isDefault: false, isAvailable: true, sortOrder: 3 },
  ],
};

const SAMPLE_MENU: MenuItemDto[] = [
  {
    id: "dish-egusi",
    slug: "egusi-soup",
    categoryId: "cat-soup",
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
    optionGroups: [SWALLOW_GROUP, EXTRAS_GROUP],
  },
  {
    id: "dish-jollof",
    slug: "jollof-rice",
    categoryId: "cat-rice",
    categorySlug: "rice-dishes",
    categoryName: "Rice Dishes",
    name: "Jollof Rice",
    description: "Party rice",
    priceCents: 1250, // bumped from 1150 to test price change detection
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
];

describe("cart line merge keys", () => {
  it("merges identical dish, option IDs (in any order), and trimmed note", () => {
    const a = buildCartLineMergeKey({
      menuItemId: "dish-1",
      selectedOptionIds: ["opt-b", "opt-a"],
      customerNote: "  No Onion ",
    });
    const b = buildCartLineMergeKey({
      menuItemId: "dish-1",
      selectedOptionIds: ["opt-a", "opt-b"],
      customerNote: "no onion",
    });
    expect(a).toBe(b);
  });

  it("keeps different option combinations or notes separate", () => {
    const base = buildCartLineMergeKey({
      menuItemId: "dish-1",
      selectedOptionIds: ["opt-a"],
    });
    const differentOption = buildCartLineMergeKey({
      menuItemId: "dish-1",
      selectedOptionIds: ["opt-b"],
    });
    const differentNote = buildCartLineMergeKey({
      menuItemId: "dish-1",
      selectedOptionIds: ["opt-a"],
      customerNote: "Extra sauce",
    });
    expect(base).not.toBe(differentOption);
    expect(base).not.toBe(differentNote);
  });
});

describe("option group validation", () => {
  it("returns swallow-specific error when required swallow is missing", () => {
    const errs = validateOptionSelections([SWALLOW_GROUP, EXTRAS_GROUP], {});
    expect(errs).toEqual([
      { groupId: "grp-swallow", message: "Choose your swallow to continue" },
    ]);
  });

  it("enforces maxSelect on multi-select groups", () => {
    const errs = validateOptionSelections([SWALLOW_GROUP, EXTRAS_GROUP], {
      "grp-swallow": ["opt-yam"],
      "grp-extras": ["opt-dodo", "opt-stew", "opt-meat"],
    });
    expect(errs).toEqual([
      { groupId: "grp-extras", message: "Choose up to 2 options for Extras" },
    ]);
  });

  it("passes when valid single and multi selections are provided", () => {
    const errs = validateOptionSelections([SWALLOW_GROUP, EXTRAS_GROUP], {
      "grp-swallow": ["opt-yam"],
      "grp-extras": ["opt-dodo"],
    });
    expect(errs).toEqual([]);
  });
});

describe("cart reconciliation against live menu", () => {
  it("flags price updates, sold-out items, and removed items", () => {
    const soldOutMenu: MenuItemDto[] = [
      { ...SAMPLE_MENU[0], isAvailable: false },
      SAMPLE_MENU[1],
    ];

    const res = reconcileCartWithMenu(
      [
        {
          lineId: "l1",
          menuItemId: "dish-egusi",
          name: "Egusi Soup",
          basePriceCents: 1350,
          quantity: 1,
          selectedOptions: [
            {
              groupId: "grp-swallow",
              groupName: "Choose your swallow",
              optionId: "opt-yam",
              optionName: "Pounded Yam",
              priceDeltaCents: 150,
            },
          ],
        },
        {
          lineId: "l2",
          menuItemId: "dish-jollof",
          name: "Jollof Rice",
          basePriceCents: 1150, // stale price!
          quantity: 2,
          selectedOptions: [],
        },
        {
          lineId: "l3",
          menuItemId: "dish-deleted",
          name: "Old Special",
          basePriceCents: 1000,
          quantity: 1,
          selectedOptions: [],
        },
      ],
      soldOutMenu
    );

    expect(res.hasBlockingIssues).toBe(true);
    expect(res.lines[0].issue).toBe("SOLD_OUT");
    expect(res.lines[1].issue).toBe("PRICE_UPDATED");
    expect(res.lines[1].liveUnitCents).toBe(1250);
    expect(res.lines[1].liveLineTotalCents).toBe(2500);
    expect(res.lines[2].issue).toBe("REMOVED");
  });
});

