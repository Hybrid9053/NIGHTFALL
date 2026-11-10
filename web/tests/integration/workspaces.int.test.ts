/**
 * NIGHTFALL M2 — Workspaces, Tasks, My Day: real-app end-to-end tests.
 * Two users (A = shopkeeper, B = teacher). Accounts are created directly with the admin API
 * here (the invitation flow itself is covered in auth.int.test.ts) and deleted afterwards.
 * Screenshots of the beginner scenario go to $NF_SHOTS (optional) for UX review.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Browser } from "./browser";
import { admin, BASE, cleanupStaleTestUsers, get, Jar, submit, userClient } from "./helpers";

const run = Date.now().toString(36);
const A = { email: `amina.${run}@test.local`, password: "AminaShop2026x", name: "Amina Hassan", locale: "en" };
const B = { email: `baraka.${run}@test.local`, password: "BarakaTeach2026x", name: "Baraka Ali", locale: "sw" };
const SHOTS = process.env.NF_SHOTS;
const state: Record<string, string> = {};
let browser: Browser;

async function readyUser(u: typeof A) {
  const { data, error } = await admin.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true });
  if (error) throw new Error(error.code);
  await admin.from("profiles").update({ full_name: u.name, locale: u.locale, onboarded_at: new Date().toISOString() }).eq("id", data.user.id);
  return data.user.id;
}

async function loginBrowser(u: typeof A, width = 1280, height = 900) {
  await browser.send("Network.clearBrowserCookies");
  await browser.viewport(width, height);
  await browser.goto(`${BASE}/login`);
  await browser.fill({ email: u.email, password: u.password });
  await browser.clickSubmit("password");
  await browser.waitFor(`location.pathname === "/" && document.body.innerText.includes(${JSON.stringify(u.name.split(" ")[0])})`, 15_000);
}

async function loginJar(u: typeof A) {
  const jar = new Jar();
  const res = await submit("/login", "$ACTION_KEY", { email: u.email, password: u.password, next: "" }, jar);
  expect(res.status).toBe(303);
  return jar;
}

const shot = async (name: string) => {
  if (SHOTS) await browser.screenshot(`${SHOTS}/m2-${name}.png`);
};
/** Wait for visible text (case-insensitive: headings and badges are styled uppercase). */
const waitText = (s: string, timeout = 10_000) =>
  browser.waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(s.toLowerCase())})`, timeout);
const inputValues = (sel: string) => browser.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => e.getClientRects().length).map((e) => e.value)`);


const QA = "form input[placeholder^='What do you need to do'], form input[placeholder^='Unahitaji kufanya nini']";
/** Type into the visible quick-add box and wait until the form holds exactly `title`. */
async function typeTask(text: string, title: string) {
  await browser.typeInto(QA, text);
  await browser.waitFor(
    `(() => { const i = [...document.querySelectorAll(${JSON.stringify(QA)})].find((e) => e.getClientRects().length); return i && i.form.querySelector('input[name="title"]').value === ${JSON.stringify(title)}; })()`,
  );
}
/** Press Add and wait until the box is cleared (the task was saved). */
async function pressAdd(label = "Add") {
  await browser.clickText(label);
  await browser.waitFor(
    `(() => { const i = [...document.querySelectorAll(${JSON.stringify(QA)})].find((e) => e.getClientRects().length); return i && i.value === ""; })()`,
    15_000,
  );
}

beforeAll(async () => {
  await cleanupStaleTestUsers();
  state.a = await readyUser(A);
  state.b = await readyUser(B);
  browser = await Browser.launch();
}, 30_000);

afterAll(async () => {
  await browser?.close();
  for (const id of [state.a, state.b]) if (id) await admin.auth.admin.deleteUser(id);
});

/* ======================================================================== */
describe("beginner scenario: a shopkeeper on a phone", () => {
  it("first visit shows a welcome and simple choices, not an empty dashboard", async () => {
    await loginBrowser(A, 390, 844);
    await waitText("Welcome to NIGHTFALL");
    const text = (await browser.text()).toLowerCase();
    for (const s of ["Personal", "Recommended", "Shop or business", "Teaching", "School"]) expect(text).toContain(s.toLowerCase());
    expect(text).not.toMatch(/\bM\d\b/); // no developer wording
    await shot("1-welcome-mobile");
  }, 30_000);

  it("creates a workspace: choose → review (edit name and lists) → create", async () => {
    await browser.clickText("Shop or business");
    await waitText("Here is your new workspace");
    await shot("2-review-mobile");
    await browser.typeInto('input[name="name"]', "Mama Amina's Shop");
    await browser.clickText('Remove list “Payments”');
    await browser.clickText("Add a list");
    await browser.waitFor(`[...document.querySelectorAll('input[name="lists"]')].filter((e) => e.getClientRects().length).length === 4`);
    await browser.typeInto('li:last-child input[name="lists"]', "Customers");
    await browser.clickText("Create workspace");
    await browser.waitFor(`location.pathname.startsWith("/w/")`, 15_000);
    await waitText("Your workspace is ready.");
    state.shopId = (await browser.url()).split("/")[2].split("?")[0];
    const { data: lists } = await admin.from("workspace_lists").select("name").eq("workspace_id", state.shopId).order("position");
    expect(lists?.map((l) => l.name)).toEqual(["Daily tasks", "Orders & suppliers", "Stock", "Customers"]);
    const { data: ws } = await admin.from("workspaces").select("name, owner_id, starter").eq("id", state.shopId).single();
    expect(ws).toEqual({ name: "Mama Amina's Shop", owner_id: state.a, starter: "business" });
  }, 40_000);

  it("adds a task in everyday words and sees what NIGHTFALL understood", async () => {
    await typeTask("Order sugar from the supplier tomorrow", "Order sugar from the supplier");
    await waitText("Due Tomorrow");
    await shot("3-quick-add-mobile");
    await pressAdd();
    await waitText("Added.");
    await waitText("Order sugar from the supplier");
    const { data } = await admin.from("activities").select("title, activity_date, owner_id").eq("workspace_id", state.shopId);
    expect(data).toHaveLength(1);
    expect(data![0].title).toBe("Order sugar from the supplier");
    expect(data![0].owner_id).toBe(state.a);
  }, 30_000);

  it("can undo the date that was understood", async () => {
    await typeTask("Read the book Today Matters", "Read the book Matters");
    await waitText("Due Today");
    await browser.clickText("Don't use this date");
    await browser.waitFor(`!document.body.innerText.includes("Due Today")`);
    await typeTask("Read the book Today Matters", "Read the book Today Matters"); // after undo: full text is kept
    await pressAdd();
    await waitText("Read the book Today Matters");
    const { data } = await admin.from("activities").select("title, activity_date").eq("workspace_id", state.shopId).eq("title", "Read the book Today Matters");
    expect(data, "exactly one task saved").toHaveLength(1);
    expect(data![0].activity_date).toBeNull();
  }, 30_000);

  it("uses More options: list + high priority + reminder", async () => {
    await typeTask("Count rice bags", "Count rice bags");
    await browser.clickText("More options");
    await browser.waitFor(`[...document.querySelectorAll("form select")].some((e) => e.getClientRects().length)`);
    const stockId = (await admin.from("workspace_lists").select("id").eq("workspace_id", state.shopId).eq("name", "Stock").single()).data!.id;
    await browser.typeInto("form select", stockId);
    await browser.typeInto("form input[type=datetime-local]", "2030-01-15T09:00");
    await browser.clickText("High");
    await browser.waitFor(`[...document.querySelectorAll('input[name="priority"]')].some((e) => e.value === "high")`);
    await pressAdd();
    await waitText("Count rice bags");
    const { data } = await admin.from("activities").select("list_id, priority, remind_at").eq("workspace_id", state.shopId).eq("title", "Count rice bags");
    expect(data).toEqual([{ list_id: stockId, priority: "high", remind_at: "2030-01-15T06:00:00+00:00" }]); // 09:00 in Dar es Salaam
    await shot("4-workspace-mobile");
  }, 30_000);

  it("My Day shows the task under Coming up, labelled with its workspace; ticking it counts as progress", async () => {
    await browser.goto(`${BASE}/`);
    await waitText("Coming up");
    const text = await browser.text();
    expect(text).toContain("Order sugar from the supplier");
    expect(text).toContain("Mama Amina's Shop"); // workspace label
    await browser.clickText("Mark “Order sugar from the supplier” as done");
    await waitText("1 of 1 done today", 15_000);
    await shot("5-my-day-mobile");
    const { data } = await admin.from("activities").select("status, completed_at").eq("workspace_id", state.shopId).eq("title", "Order sugar from the supplier");
    expect(data, "exactly one task").toHaveLength(1);
    expect(data![0].status).toBe("done");
    expect(data![0].completed_at).not.toBeNull();
    // and back (mistakes are easy to undo)
    await browser.clickText("Mark “Order sugar from the supplier” as not done");
    await browser.waitFor(`!document.body.innerText.includes("1 of 1 done today")`, 15_000);
  }, 40_000);

  it("edits a task (date, notes) and deletes it with confirmation", async () => {
    await browser.goto(`${BASE}/activities`);
    await browser.clickText("Count rice bags", "a");
    await waitText("Save changes");
    await browser.typeInto('textarea[name="notes"]', "Big bags only");
    await browser.typeInto('input[name="date"]', "2030-01-14");
    await browser.clickText("Save changes");
    await waitText("Changes saved.");
    expect((await admin.from("activities").select("notes, activity_date").eq("workspace_id", state.shopId).eq("title", "Count rice bags").single()).data).toEqual({ notes: "Big bags only", activity_date: "2030-01-14" });
    await browser.clickText("Delete", "button");
    await waitText("Delete this permanently?");
    await browser.clickText("Yes, delete");
    await waitText("Deleted.", 15_000);
    expect((await admin.from("activities").select("id").eq("workspace_id", state.shopId).eq("title", "Count rice bags")).data).toEqual([]);
  }, 40_000);
});

/* ======================================================================== */
describe("Swahili user", () => {
  it("creates a teaching workspace in Swahili and adds a task with 'kesho'", async () => {
    await loginBrowser(B);
    await waitText("Karibu NIGHTFALL");
    await browser.clickText("Ualimu");
    await waitText("Hili ndilo eneo lako jipya");
    expect(await inputValues('input[name="lists"]')).toEqual(["Maandalizi ya masomo", "Kusahihisha", "Shughuli za darasa", "Mikutano"]); // proposed in Swahili
    await browser.clickText("Unda eneo la kazi");
    await browser.waitFor(`location.pathname.startsWith("/w/")`, 15_000);
    state.teachId = (await browser.url()).split("/")[2].split("?")[0];
    await typeTask("Sahihisha insha za Kidato cha 2 kesho", "Sahihisha insha za Kidato cha 2");
    await waitText("Tarehe: Kesho");
    await pressAdd("Ongeza");
    await waitText("Sahihisha insha za Kidato cha 2");
    const { data } = await admin.from("activities").select("title, activity_date").eq("workspace_id", state.teachId).single();
    expect(data?.title).toBe("Sahihisha insha za Kidato cha 2");
    expect(data?.activity_date).not.toBeNull();
    await shot("6-teaching-sw-desktop");
  }, 40_000);
});

/* ======================================================================== */
describe("isolation between users", () => {
  it("B cannot open A's workspace, settings or tasks — and learns nothing about them", async () => {
    const jar = await loginJar(B);
    const { data: aTask } = await admin.from("activities").select("id").eq("workspace_id", state.shopId).limit(1).single();
    for (const path of [`/w/${state.shopId}`, `/w/${state.shopId}/settings`, `/activities/${aTask!.id}`]) {
      const page = await get(path, jar);
      expect(page.html, path).not.toContain("Mama Amina");
      expect(page.html, path).not.toContain("Order sugar");
      expect(page.html, path).toContain("NEXT_HTTP_ERROR_FALLBACK;404"); // rendered as "not found" — same as a non-existent id
    }
    for (const path of ["/", "/activities", "/schedule", "/workspaces"]) {
      const page = await get(path, jar);
      expect(page.status).toBe(200);
      expect(page.html, path).not.toContain("Mama Amina");
      expect(page.html, path).not.toContain("Order sugar");
    }
  }, 30_000);

  it("a tampered form cannot add a task to someone else's workspace", async () => {
    const jar = await loginJar(B);
    const before = (await admin.from("activities").select("id").eq("workspace_id", state.shopId)).data!.length;
    const res = await submit("/activities", "workspaceId", { type: "task", title: "Injected by B", workspaceId: state.shopId, listId: "", date: "", startTime: "", endTime: "", remindAt: "", priority: "normal", repeat: "none", repeatUntil: "" }, jar);
    expect(res.status).toBe(200);
    expect((await admin.from("activities").select("id").eq("workspace_id", state.shopId)).data!.length).toBe(before);
    expect((await admin.from("activities").select("id").eq("workspace_id", state.shopId).eq("title", "Injected by B")).data).toEqual([]);
  }, 30_000);

  it("RLS through the public API: B sees only B's workspaces, lists and tasks", async () => {
    const b = await userClient(B.email, B.password);
    const ws = await b.client.from("workspaces").select("id");
    expect(ws.data?.map((w) => w.id)).toEqual([state.teachId]);
    expect((await b.client.from("activities").select("id").eq("workspace_id", state.shopId)).data).toEqual([]);
    expect((await b.client.from("workspace_lists").select("id").eq("workspace_id", state.shopId)).data).toEqual([]);
    const ins = await b.client.from("workspace_members").insert({ workspace_id: state.shopId, user_id: b.userId, role: "owner" });
    expect(ins.error?.code).toBe("42501");
    const upd = await b.client.from("workspaces").update({ name: "pwned" }).eq("id", state.shopId).select();
    expect(upd.data).toEqual([]);
  });
});

/* ======================================================================== */
describe("archive, delete and restore (mistakes are recoverable)", () => {
  it("archive hides the workspace's tasks from My Day and makes it read-only; bring it back restores", async () => {
    await loginBrowser(A);
    await browser.goto(`${BASE}/w/${state.shopId}/settings`);
    await browser.clickText("Archive workspace");
    await browser.waitFor(`location.pathname === "/workspaces"`, 15_000);
    await waitText("Workspace archived.");
    expect((await admin.from("workspaces").select("status").eq("id", state.shopId).single()).data?.status).toBe("archived");
    await browser.goto(`${BASE}/`);
    await waitText("Your workspaces are archived or deleted"); // not the new-user welcome
    // no task row for the archived workspace's task (the starter cards' example text may mention sugar)
    expect(await browser.visible('[aria-label="Mark “Order sugar from the supplier” as done"]')).toBe(false);
    expect(await browser.visible('[aria-label="Mark “Order sugar from the supplier” as not done"]')).toBe(false);
    await browser.goto(`${BASE}/workspaces`);
    await browser.clickText("Bring it back");
    await browser.waitFor(`location.pathname === "/w/${state.shopId}"`, 15_000);
  }, 40_000);

  it("delete moves to Recently deleted; restore brings everything back", async () => {
    await browser.goto(`${BASE}/w/${state.shopId}/settings`);
    await browser.clickText("Delete workspace");
    await waitText("Moved to Recently deleted", 15_000);
    await waitText("Recently deleted");
    await browser.clickText("Restore");
    await browser.waitFor(`location.pathname === "/w/${state.shopId}"`, 15_000);
    await waitText("Workspace restored.");
    await waitText("Order sugar from the supplier");
  }, 40_000);

  it("delete forever needs the exact workspace name", async () => {
    await browser.goto(`${BASE}/w/${state.shopId}/settings`);
    await browser.clickText("Delete workspace");
    await waitText("Recently deleted", 15_000);
    await browser.clickText("Delete forever", "summary");
    await browser.typeInto('input[name="confirmName"]', "Wrong name");
    await browser.submitFormOf('input[name="confirmName"]');
    await waitText("The name you typed doesn't match.");
    expect((await admin.from("workspaces").select("id").eq("id", state.shopId)).data).toHaveLength(1);
    await browser.typeInto('input[name="confirmName"]', "Mama Amina's Shop");
    await browser.submitFormOf('input[name="confirmName"]');
    await waitText("Workspace deleted for good.", 15_000);
    expect((await admin.from("workspaces").select("id").eq("id", state.shopId)).data).toEqual([]);
    expect((await admin.from("activities").select("id").eq("workspace_id", state.shopId)).data).toEqual([]);
    const { data: trail } = await admin.from("audit_events").select("action").eq("workspace_id", state.shopId).order("id");
    expect(trail?.map((e) => e.action)).toEqual([
      "workspace.create",
      "workspace.archive",
      "workspace.unarchive",
      "workspace.move_to_bin",
      "workspace.restore",
      "workspace.move_to_bin",
      "workspace.delete_permanently",
    ]);
  }, 40_000);
});
