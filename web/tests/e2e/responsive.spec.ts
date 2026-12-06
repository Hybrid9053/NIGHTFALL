import { expect, test } from "@playwright/test";
import { ROUTES, freshStart, watchConsole } from "./helpers";

const VIEWPORTS = [
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "laptop-1280", width: 1280, height: 800 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "small-360", width: 360, height: 740 },
];

test.describe("15 · Responsive layouts", () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name}: no horizontal overflow, navigation reachable, dialogs fit`, async ({ page }) => {
      const errors = watchConsole(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await freshStart(page);
      for (const r of ROUTES) {
        await page.goto(r.path);
        await expect(page.locator("main h1").first()).toBeVisible();
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${r.path} overflows by ${overflow}px at ${vp.width}px`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `screenshots/responsive/${vp.name}/${r.label.toLowerCase()}.png`, fullPage: true });
      }
      // Navigation is reachable at every size
      if (vp.width >= 1024) await expect(page.getByRole("navigation", { name: "Primary", exact: true })).toBeVisible();
      else await expect(page.getByRole("navigation", { name: "Primary (mobile)" })).toBeVisible();

      // Dialog fits the screen
      await page.goto("/prototype/university");
      await page.getByRole("button", { name: "New course" }).click();
      await page.waitForTimeout(400); // let the entrance animation finish
      const box = await page.getByRole("dialog", { name: "New course" }).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
      await page.screenshot({ path: `screenshots/responsive/${vp.name}/dialog-new-course.png` });

      // Touch targets on small screens: primary nav items ≥ 44px tall
      if (vp.width < 1024) {
        const links = page.getByRole("navigation", { name: "Primary (mobile)" }).getByRole("link");
        for (const l of await links.all()) {
          const b = await l.boundingBox();
          expect(b!.height).toBeGreaterThanOrEqual(44);
        }
      }
      expect(errors).toEqual([]);
    });
  }
});
