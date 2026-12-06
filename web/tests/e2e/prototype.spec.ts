import { expect, test } from "@playwright/test";
import { ROUTES, freshStart, shot, toast, watchConsole } from "./helpers";

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = watchConsole(page);
});
test.afterEach(async () => {
  expect(consoleErrors, `Console errors:\n${consoleErrors.join("\n")}`).toEqual([]);
});

test("1 · Home opens with greeting, quick actions and recent items", async ({ page }, info) => {
  await freshStart(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening), Amani/);
  await expect(page.getByRole("heading", { name: "Quick actions" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Eigenvalues, explained simply/ })).toBeVisible();
  await shot(page, info, "01-home");
});

test("2 · Sidebar navigates through every section without reloads", async ({ page }) => {
  await freshStart(page);
  await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 42));
  const nav = page.getByRole("navigation", { name: "Primary", exact: true });
  for (const r of ROUTES) {
    await nav.getByRole("link", { name: r.label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${r.path}$`));
    await expect(page.locator("main h1").first()).toContainText(r.heading);
    await expect(nav.getByRole("link", { name: r.label, exact: true })).toHaveAttribute("aria-current", "page");
  }
  // Same JS context → client-side navigation, no full page reload.
  expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(42);
});

test("3–5 · Create, rename and switch workspaces; changes persist after refresh", async ({ page }, info) => {
  await freshStart(page);
  // Create via the workspace switcher
  await page.getByRole("button", { name: /Current workspace: University/ }).first().click();
  await page.getByRole("menuitem", { name: "New workspace" }).click();
  const dialog = page.getByRole("dialog", { name: "New workspace" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  await expect(dialog.getByRole("alert")).toContainText("at least 2 characters");
  await dialog.getByLabel("Name").fill("University"); // duplicate
  await expect(dialog.getByRole("alert")).toContainText("already have");
  await dialog.getByLabel("Name").fill("Thesis");
  await dialog.getByRole("button", { name: "Icon flask" }).click();
  await dialog.getByText("Warm", { exact: true }).click();
  await shot(page, info, "03-create-workspace-dialog", false);
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  await expect(toast(page, "Workspace “Thesis” created")).toBeVisible();
  await expect(page).toHaveURL(/\/prototype\/workspaces$/);
  await expect(page.getByRole("button", { name: /Current workspace: Thesis/ }).first()).toBeVisible();

  // Rename in workspace settings
  await page.getByRole("button", { name: /Thesis/, pressed: true }).click();
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("Final-year thesis");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(toast(page, "Renamed to “Final-year thesis”")).toBeVisible();

  // Edit personality & instructions
  await page.getByRole("tab", { name: "Personality" }).click();
  await page.getByLabel("Assistant name").fill("Sage");
  await page.getByLabel("Custom instructions").fill("Cite sources and keep a formal tone.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(toast(page, "Personality saved")).toBeVisible();

  // Model + tools
  await page.getByRole("tab", { name: "Model" }).click();
  await page.getByText("Deep", { exact: true }).click();
  await expect(toast(page, "will use Deep")).toBeVisible();
  await page.getByRole("tab", { name: /Tools/ }).click();
  await page.getByRole("switch", { name: "Cloud drive" }).click();
  await expect(page.getByRole("switch", { name: "Cloud drive" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("tab", { name: "Privacy" }).click();
  await expect(page.getByText("stored only in this browser")).toBeVisible();
  await shot(page, info, "04-workspace-settings");

  // Switch to another workspace
  await page.getByRole("button", { name: /Current workspace: Final-year thesis/ }).first().click();
  await page.getByRole("menuitemradio", { name: "Freelance" }).click();
  await expect(toast(page, "Switched to Freelance")).toBeVisible();
  await expect(page.getByRole("button", { name: /Current workspace: Freelance/ }).first()).toBeVisible();

  // Refresh → everything is still there
  await page.reload();
  await expect(page.getByRole("button", { name: /Current workspace: Freelance/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Final-year thesis/ }).first()).toBeVisible();
  await page.getByRole("button", { name: /Final-year thesis/ }).first().click();
  await page.getByRole("tab", { name: "Personality" }).click();
  await expect(page.getByLabel("Assistant name")).toHaveValue("Sage");
  await expect(page.getByLabel("Custom instructions")).toHaveValue("Cite sources and keep a formal tone.");
});

test("Delete workspace requires typed confirmation", async ({ page }) => {
  await freshStart(page, "/prototype/workspaces");
  await page.getByRole("button", { name: "Actions for Freelance" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const d = page.getByRole("dialog", { name: /Delete “Freelance”/ });
  const confirm = d.getByRole("button", { name: "Delete workspace" });
  await expect(confirm).toBeDisabled();
  await d.getByLabel(/Type “Freelance”/).fill("Freelance");
  await confirm.click();
  await expect(toast(page, "Workspace “Freelance” deleted")).toBeVisible();
  await expect(page.getByRole("list", { name: "Your workspaces" }).getByText("Freelance")).toHaveCount(0);
});

test("6 · Chat: send a message, get a simulated reply, use model selector, attachments and message menu", async ({ page }, info) => {
  await freshStart(page, "/prototype/assistant");
  await page.getByRole("button", { name: "New conversation", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "How can Tutor help?" })).toBeVisible();

  await page.getByRole("button", { name: /Model: Deep/ }).click();
  await page.getByRole("menuitemradio", { name: /Swift/ }).click();
  await expect(page.getByRole("button", { name: /Model: Swift/ })).toBeVisible();

  await page.getByTestId("chat-file").setInputFiles({ name: "lecture-notes.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(2048) });
  await expect(page.getByRole("list", { name: "Attached files" })).toContainText("lecture-notes.pdf");

  const composer = page.getByLabel("Message Tutor");
  await composer.fill("Explain what a determinant is");
  await composer.press("Enter");
  await expect(page.locator("main ol").getByText("Explain what a determinant is")).toBeVisible();
  await expect(page.getByText(/Swift · simulated/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Explain what a determinant is");

  // Message action menu
  await page.getByRole("button", { name: "Message actions" }).last().click();
  await page.getByRole("menuitem", { name: "Pin" }).click();
  await expect(toast(page, "Pinned")).toBeVisible();
  await page.getByRole("button", { name: "Good response" }).last().click();
  await expect(page.getByRole("button", { name: "Good response" }).last()).toHaveClass(/bg-surface-raised/);
  await shot(page, info, "06-assistant-chat");

  // Error state + retry
  await composer.fill("simulate error please");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/Swift · simulated/).nth(1)).toBeVisible({ timeout: 15_000 });

  // Voice (simulated)
  await page.getByRole("button", { name: "Voice input" }).click();
  const voice = page.getByRole("dialog", { name: "Voice" });
  await voice.getByRole("button", { name: "Start listening" }).click();
  await expect(voice.getByText("Listening…")).toBeVisible();
  await voice.getByRole("button", { name: "Stop listening" }).click();
  await voice.getByRole("button", { name: "Edit first" }).click({ timeout: 5000 });
  await expect(voice).toBeHidden();
  await expect(composer).not.toHaveValue("");
});

test("7 · Global search finds content and opens it", async ({ page }) => {
  await freshStart(page);
  await page.keyboard.press("Control+k");
  const d = page.getByRole("dialog", { name: "Search" });
  await expect(d).toBeVisible();
  await d.getByRole("combobox", { name: "Search NIGHTFALL" }).fill("zanzibar");
  await expect(d.getByRole("option", { name: /Weekend in Zanzibar/ })).toBeVisible();
  await d.getByRole("combobox").press("Enter");
  await expect(page).toHaveURL(/\/prototype\/assistant$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Weekend in Zanzibar");
  // no-results state
  await page.getByRole("button", { name: "Search everything" }).first().click();
  await page.getByRole("combobox", { name: "Search NIGHTFALL" }).fill("qqqqzzzz");
  await expect(page.getByText("No results for “qqqqzzzz”")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Search" })).toBeHidden();
});

test("Memory: search, add, edit, delete and sharing permissions", async ({ page }, info) => {
  await freshStart(page, "/prototype/memory");
  await page.getByLabel("Search memories").fill("vegetarian");
  await expect(page.locator("main ul li.nf-card")).toHaveCount(1);
  await page.getByLabel("Search memories").fill("");
  await page.getByRole("button", { name: "Add memory" }).click();
  const d = page.getByRole("dialog", { name: "Add memory" });
  await d.getByRole("button", { name: "Save memory" }).click();
  await expect(d.getByRole("alert")).toContainText("at least a few words");
  await d.getByLabel("Memory", { exact: true }).fill("Prefers studying in the early morning.");
  await d.getByText("Choose workspaces").click();
  await d.getByRole("button", { name: "Save memory" }).click();
  await expect(d.getByRole("alert")).toContainText("at least one workspace");
  await d.getByRole("checkbox", { name: /Personal/ }).check();
  await d.getByRole("button", { name: "Save memory" }).click();
  await expect(toast(page, "Memory saved")).toBeVisible();
  await expect(page.getByText("Shared with Personal").first()).toBeVisible();
  // Permission demo: viewing as Freelance (private) shows fewer memories
  await page.getByLabel("View as workspace").selectOption({ label: "Freelance" });
  await expect(page.getByText(/can use\s+1\s+of 6 memories/)).toBeVisible();
  await shot(page, info, "memory");
  // Edit + delete
  await page.getByRole("button", { name: "Memory actions" }).first().click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("dialog", { name: "Edit memory" }).getByLabel("Memory", { exact: true }).fill("Prefers studying at 6 am.");
  await page.getByRole("button", { name: "Save changes" }).click();
  const memList = page.getByRole("tabpanel");
  await expect(memList.getByText("Prefers studying at 6 am.")).toBeVisible();
  await page.getByRole("button", { name: "Memory actions" }).first().click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete memory" }).click();
  await expect(memList.getByText("Prefers studying at 6 am.")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(memList.getByText("Prefers studying at 6 am.")).toBeVisible();
});

test("Tools: filter, details, simulated connect/disconnect and error retry", async ({ page }, info) => {
  await freshStart(page, "/prototype/tools");
  await page.getByRole("tab", { name: /Not connected/ }).click();
  await page.getByLabel("Search tools").fill("email");
  const card = page.locator("li", { has: page.getByRole("heading", { name: "Email" }) });
  await card.getByRole("button", { name: "Connect" }).click();
  await expect(toast(page, "Email connected (simulated)")).toBeVisible({ timeout: 5000 });
  await page.getByLabel("Search tools").fill("");
  await page.getByRole("tab", { name: /^All/ }).click();
  // first attempt for "Code host" fails on purpose
  const code = page.locator("li", { has: page.getByRole("heading", { name: "Code host" }) });
  await code.getByRole("button", { name: "Connect" }).click();
  await expect(code.getByRole("alert")).toContainText("Connection failed", { timeout: 5000 });
  await code.getByRole("button", { name: "Try again" }).click();
  await expect(code.getByText("Connected", { exact: true })).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Details for Calendar" }).click();
  const d = page.getByRole("dialog", { name: "Calendar" });
  await expect(d.getByText("What it can do")).toBeVisible();
  await shot(page, info, "tools-details", false);
  await d.getByRole("button", { name: "Disconnect" }).click();
  await page.getByRole("dialog", { name: /Disconnect Calendar/ }).getByRole("button", { name: "Disconnect" }).click();
  await expect(toast(page, "Calendar disconnected")).toBeVisible();
});

test("8–9 · University: create a course, upload a document, notes and practice", async ({ page }, info) => {
  await freshStart(page, "/prototype/university");
  await page.getByRole("button", { name: "New course" }).click();
  const d = page.getByRole("dialog", { name: "New course" });
  await d.getByRole("button", { name: "Create course" }).click();
  await expect(d.getByText("Enter the course name.")).toBeVisible();
  await expect(d.getByText("Choose the exam date.")).toBeVisible();
  await d.getByLabel("Code").fill("CS 101");
  await d.getByLabel("Course name").fill("Operating Systems");
  await d.getByLabel("Exam date").fill("2027-02-15");
  await d.getByRole("button", { name: "Create course" }).click();
  await expect(toast(page, "Course “Operating Systems” created")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Operating Systems" })).toBeVisible();

  await page.getByLabel("New topic").fill("Process scheduling");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("checkbox", { name: "Process scheduling" }).check();
  await expect(page.getByText("1 of 1 topics revised")).toBeVisible();

  await page.getByTestId("course-file").setInputFiles({ name: "Lecture 01 - Processes.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(300_000) });
  await expect(page.getByRole("tab", { name: /Documents/ })).toHaveAttribute("aria-selected", "true");
  const docs = page.getByRole("list", { name: "Documents" });
  await expect(docs).toContainText("Lecture 01 - Processes.pdf");
  await expect(docs.getByText("Processing…")).toBeVisible();
  await expect(docs.getByText("Ready")).toBeVisible({ timeout: 5000 });
  // unsupported type is rejected
  await page.getByTestId("course-file").setInputFiles({ name: "virus.exe", mimeType: "application/octet-stream", buffer: Buffer.alloc(10) });
  await expect(toast(page, "isn't a supported type")).toBeVisible();
  await shot(page, info, "08-course-documents");

  await page.getByRole("tab", { name: "Revision notes" }).click();
  await page.getByRole("button", { name: "Generate revision notes" }).click();
  await expect(page.getByRole("heading", { name: "Focus next" })).toBeVisible({ timeout: 5000 });
  await page.getByRole("tab", { name: "Practice" }).click();
  await page.getByRole("button", { name: "Generate practice questions" }).click();
  await expect(page.getByRole("group").first()).toBeVisible({ timeout: 5000 });
  await page.getByRole("group").first().getByRole("radio").first().check();
  await expect(page.getByText(/Score: 1 of 1/)).toBeVisible();
  await shot(page, info, "09-course-practice");

  // Back to the list and search course content
  await page.getByRole("button", { name: "University", exact: true }).click();
  await page.getByLabel("Search course content").fill("graph");
  await expect(page.getByRole("list", { name: "Search results" })).toContainText("Data Structures");
});

test("10 · Settings: every section has working controls and persists", async ({ page }, info) => {
  await freshStart(page, "/prototype/settings");
  // Profile validation
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await page.getByLabel("Email").fill("amani@nightfall.test");
  await page.getByLabel("Full name").fill("Amani K. Juma");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(toast(page, "Profile saved")).toBeVisible();
  // Appearance
  await page.getByRole("tab", { name: "Appearance" }).click();
  await page.getByRole("button", { name: "ice" }).click();
  await page.getByRole("radio", { name: "Compact" }).click();
  await page.getByRole("radio", { name: "Large" }).click();
  await expect(page.locator(".nf-proto")).toHaveAttribute("data-density", "compact");
  expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe("17.5px");
  await page.getByRole("radio", { name: "Default" }).click();
  await page.getByRole("switch", { name: "Reduce motion" }).click();
  await shot(page, info, "10-settings-appearance");
  // Notifications
  await page.getByRole("tab", { name: "Notifications" }).click();
  await page.getByRole("switch", { name: "Assistant updates" }).click();
  await expect(page.getByRole("switch", { name: "Assistant updates" })).toHaveAttribute("aria-checked", "true");
  await page.getByLabel("From").fill("23:00");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(toast(page, "Quiet hours 23:00")).toBeVisible();
  // Privacy
  await page.getByRole("tab", { name: "Privacy" }).click();
  await page.getByRole("switch", { name: "Use memory" }).click();
  await page.getByLabel("Delete conversations after").selectOption("30");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my data" }).click();
  expect((await download).suggestedFilename()).toBe("nightfall-prototype-data.json");
  // Permissions
  await page.getByRole("tab", { name: "Workspace permissions" }).click();
  await page.getByRole("switch", { name: "Allow sharing memories between workspaces" }).click();
  // AI
  await page.getByRole("tab", { name: "AI preferences" }).click();
  await page.getByLabel("Default model for new workspaces").selectOption("deep");
  await page.getByRole("radio", { name: "Detailed" }).click();
  await page.getByRole("button", { name: "Preview voice" }).click();
  await expect(toast(page, "preview (simulated")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /Account menu for Amani K. Juma/ }).first()).toBeVisible();
  await page.getByRole("tab", { name: "AI preferences" }).click();
  await expect(page.getByLabel("Default model for new workspaces")).toHaveValue("deep");
  await page.getByRole("tab", { name: "Privacy" }).click();
  await expect(page.getByRole("switch", { name: "Use memory" })).toHaveAttribute("aria-checked", "false");
});

test("11 · Dialogs and menus open and close (Escape, close button, backdrop) and restore focus", async ({ page }) => {
  await freshStart(page);
  const opener = page.getByRole("button", { name: "Search everything" }).first();
  await opener.click();
  await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();

  await page.getByRole("button", { name: /Notifications, 2 unread/ }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toBeVisible();
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Notifications" })).toBeHidden();

  await page.getByRole("button", { name: /Account menu/ }).first().click();
  await expect(page.getByRole("menu", { name: "Account" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  await page.getByRole("button", { name: /Account menu/ }).first().click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("dialog", { name: "Sign out is simulated" })).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Collapsible sidebar
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();
});

test("Activity: search, filter by workspace, open details", async ({ page }, info) => {
  await freshStart(page, "/prototype/activity");
  await page.getByRole("button", { name: /Workspace filter/ }).click();
  await page.getByRole("menuitemradio", { name: "Freelance" }).click();
  await expect(page.locator("main section li")).toHaveCount(2);
  await page.getByLabel("Search history").fill("proposal");
  await expect(page.locator("main section li")).toHaveCount(1);
  await page.locator("main section li button").first().click();
  const d = page.getByRole("dialog", { name: "Drafted a proposal outline" });
  await expect(d.getByText("This browser only")).toBeVisible();
  await shot(page, info, "activity-details", false);
  await d.getByRole("button", { name: /Open conversation/ }).click();
  await expect(page).toHaveURL(/assistant$/);
});

test("13 · No dead buttons: every visible button does something", async ({ page }) => {
  test.setTimeout(240_000);
  const dead: string[] = [];
  const snapshot = () =>
    page.evaluate(() => `${location.href}|${document.body.innerHTML.length}|${document.body.innerText.length}|${localStorage.getItem("nightfall.prototype.v1")?.length}|${document.activeElement?.outerHTML.slice(0, 80)}`);
  for (const r of ROUTES) {
    await freshStart(page, r.path);
    const count = await page.locator("main button:visible").count();
    for (let i = 0; i < count; i++) {
      await page.goto(r.path);
      await expect(page.locator("main h1").first()).toBeVisible();
      const btn = page.locator("main button:visible").nth(i);
      if (!(await btn.count())) continue;
      const label = ((await btn.getAttribute("aria-label")) ?? (await btn.innerText())).trim().slice(0, 50);
      expect(label, `Button #${i} on ${r.path} has no accessible name`).not.toBe("");
      if (await btn.isDisabled()) continue;
      const before = await snapshot();
      await btn.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(250);
      const after = await snapshot();
      if (before === after) dead.push(`${r.path} → “${label}”`);
      await page.keyboard.press("Escape");
    }
  }
  expect(dead, `Buttons with no visible effect:\n${dead.join("\n")}`).toEqual([]);
});
