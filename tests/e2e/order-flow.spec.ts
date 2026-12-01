import { test, expect } from "@playwright/test";

test.describe("Direct ordering end-to-end flow", () => {
  test("clicking Add on Jollof Rice opens customization sheet with protein, spice, extras, and note", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. From Home Popular row
    await page.goto("/");
    await page.getByRole("button", { name: /Add Jollof Rice to order/i }).click();
    const homeSheet = page.getByRole("dialog", { name: "Jollof Rice" });
    await expect(homeSheet).toBeVisible();
    await expect(homeSheet.getByText("Choose your protein")).toBeVisible();
    await expect(homeSheet.getByText("Spice level")).toBeVisible();
    await expect(homeSheet.getByText("Extras")).toBeVisible();
    await expect(homeSheet.getByLabel(/Kitchen note/i)).toBeVisible();
    await page.keyboard.press("Escape");

    // 2. From /menu card Add button
    await page.goto("/menu");
    await page.getByRole("button", { name: /Add Jollof Rice to order/i }).first().click();
    const menuSheet = page.getByRole("dialog", { name: "Jollof Rice" });
    await expect(menuSheet).toBeVisible();
    await menuSheet.getByRole("radio", { name: /Beef/i }).click();
    await menuSheet.getByRole("button", { name: /Add to order · €14\.00/i }).click();
    await expect(page.getByRole("button", { name: /View order/i })).toBeVisible();
  });

  test("menu -> add swallow dish -> checkout as pickup -> mock approve -> confirmation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Open menu & pick Egusi Soup (requires swallow selection)
    await page.goto("/menu");
    await page.getByRole("button", { name: /Pick swallow/i }).first().click();

    const sheet = page.getByRole("dialog", { name: "Egusi Soup" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("radio", { name: /Pounded Yam/i }).click();
    await sheet.getByRole("radio", { name: /Chicken/i }).click();
    await sheet.getByLabel(/Kitchen note/i).fill("Not too salty");
    await sheet.getByRole("button", { name: /Add to order/i }).click();

    // 2. Open Cart Drawer -> switch to Pickup -> Continue to checkout
    await page.getByRole("button", { name: /View order/i }).click();
    const cartDialog = page.getByRole("dialog", { name: /Your order/i });
    await expect(cartDialog).toBeVisible();
    await cartDialog.getByRole("button", { name: "Pickup", exact: true }).click();
    await cartDialog.getByRole("link", { name: /Continue to checkout/i }).click();

    // 3. Checkout form (Pickup)
    await expect(page).toHaveURL(/\/checkout/);
    await page.getByLabel(/Full name/i).fill("Amaka Okafor");
    await page.getByLabel(/Phone/i).fill("+34 631 611 759");
    await page.getByLabel(/Email/i).fill("amaka@example.com");

    // Ensure a valid slot is selected if closed now, or ASAP if open
    const asapBtn = page.getByRole("button", { name: /ASAP/i });
    if (await asapBtn.isDisabled()) {
      await page.getByRole("button", { name: /Choose a time/i }).click();
      const firstSlot = page.locator("button.tabular-nums").first();
      await firstSlot.click();
    }

    await page.getByRole("checkbox", { name: /Order Terms/i }).check();
    await page.getByRole("button", { name: /Pay .* securely/i }).click();

    // 4. Mock Gateway -> Approve Payment (triggers server webhook)
    await expect(page).toHaveURL(/\/checkout\/mock-pay\?orderId=/);
    await page.getByRole("button", { name: /Approve payment/i }).click();

    // 5. Confirmation & Tracking page
    await expect(page).toHaveURL(/\/order\//);
    await expect(page.getByRole("heading", { name: "Order confirmed!" })).toBeVisible();
    await expect(page.getByText(/TRZ-\d+/)).toBeVisible();
    await expect(page.getByText("Amaka Okafor")).toBeVisible();
    await expect(page.getByText("Ready for pickup")).toBeVisible();
  });
});

