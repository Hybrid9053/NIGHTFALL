import { expect, type Page, type TestInfo } from "@playwright/test";

export const ROUTES = [
  { path: "/prototype", label: "Home", heading: /Good (morning|afternoon|evening)/ },
  { path: "/prototype/assistant", label: "Assistant", heading: /New conversation|Eigenvalues/ },
  { path: "/prototype/workspaces", label: "Workspaces", heading: "Workspaces" },
  { path: "/prototype/memory", label: "Memory", heading: "Memory" },
  { path: "/prototype/tools", label: "Tools", heading: "Tools & integrations" },
  { path: "/prototype/university", label: "University", heading: "University" },
  { path: "/prototype/activity", label: "Activity", heading: "Activity" },
  { path: "/prototype/settings", label: "Settings", heading: "Settings" },
] as const;

/** Collects console errors and uncaught page errors for the whole test. */
export function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Fresh sample data for each test. */
export async function freshStart(page: Page, path = "/prototype") {
  await page.goto("/prototype");
  await page.evaluate(() => localStorage.removeItem("nightfall.prototype.v1"));
  await page.goto(path);
  await expect(page.locator("main h1").first()).toBeVisible();
}

export async function shot(page: Page, info: TestInfo, name: string, fullPage = true) {
  const file = `screenshots/${info.project.name}/${name}.png`;
  await page.screenshot({ path: file, fullPage });
  return file;
}

export const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text }).first();
