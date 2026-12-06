import { expect, test } from "@playwright/test";
import { freshStart, shot, watchConsole } from "./helpers";

test.describe("12 · Mobile navigation", () => {

  test("bottom tabs, More drawer, workspace switcher and chat work on a phone", async ({ page }, info) => {
    const errors = watchConsole(page);
    await freshStart(page);
    await shot(page, info, "mobile-home");
    const bottom = page.getByRole("navigation", { name: "Primary (mobile)" });
    await expect(bottom).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary", exact: true })).toBeHidden();

    await bottom.getByRole("link", { name: "Assistant" }).tap();
    await expect(page).toHaveURL(/assistant$/);
    await expect(bottom.getByRole("link", { name: "Assistant" })).toHaveAttribute("aria-current", "page");

    // History sheet on mobile
    await page.getByRole("button", { name: "Conversation history" }).tap();
    const sheet = page.getByRole("dialog", { name: "Conversations" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: /Weekend in Zanzibar|Eigenvalues/ }).first().tap();
    await expect(sheet).toBeHidden();

    // Send a message on mobile
    await page.getByRole("textbox", { name: /^Message / }).fill("Make a 3-day revision plan");
    await page.getByRole("button", { name: "Send message" }).tap();
    await expect(page.getByText("A simple plan").last()).toBeVisible({ timeout: 15_000 });
    await shot(page, info, "mobile-assistant", false);

    // More → drawer → Settings
    await bottom.getByRole("button", { name: "More sections" }).tap();
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    await expect(drawer).toBeVisible();
    await shot(page, info, "mobile-drawer", false);
    await drawer.getByRole("link", { name: "Settings" }).tap();
    await expect(page).toHaveURL(/settings$/);
    await expect(drawer).toBeHidden();

    // Drawer closes with its close button, and the workspace switcher works inside it
    await page.getByRole("button", { name: "Open navigation" }).tap();
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: /Current workspace/ }).tap();
    await page.getByRole("menuitemradio", { name: "Personal" }).tap();
    await expect(page.getByRole("status").filter({ hasText: "Switched to Personal" })).toBeVisible();
    await page.getByRole("button", { name: "Close navigation" }).tap();
    await expect(drawer).toBeHidden();

    // Search on mobile
    await page.getByRole("button", { name: "Search everything" }).last().tap();
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    await page.getByRole("button", { name: "Close dialog" }).tap();
    expect(errors).toEqual([]);
  });
});
