/**
 * NIGHTFALL M3 — real-world acceptance tests (directive §13) against the running app + local
 * Supabase, in a real headless Chrome. One independent account per persona + an attacker.
 * Workspaces for B–D are created through the app's own create_workspace() as that user;
 * A's is created through the UI. All accounts are deleted afterwards (and deletion is checked).
 */
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { sw } from "@/i18n/sw";
import { addDays, nowInZone, weekDates } from "@/lib/dates";
import { Browser } from "./browser";
import { admin, BASE, cleanupStaleTestUsers, get, Jar, submit, userClient } from "./helpers";

const run = Date.now().toString(36);
const mk = (who: string, name: string) => ({ email: `${who}.${run}@test.local`, password: `${who[0].toUpperCase()}${who}Pass2026x`, name });
const U = {
  student: mk("student", "Neema Said"),
  uni: mk("uni", "Juma Bakari"),
  teacher: mk("teacher", "Mwalimu Asha"),
  shop: mk("shop", "Hamisi Duka"),
  person: mk("person", "Rehema Ali"),
  attacker: mk("attacker", "Eve Mallory"),
};
type Persona = (typeof U)[keyof typeof U];
const ids: Record<string, string> = {};
const ZONE = "Africa/Dar_es_Salaam";
const today = () => nowInZone(ZONE).date;
const SHOTS = process.env.NF_SHOTS;
let b: Browser;

const QA = "form input[maxlength='400']"; // the quick-add box (placeholder changes with the type)

async function readyUser(u: Persona) {
  const { data, error } = await admin.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true });
  if (error) throw new Error(error.code);
  await admin.from("profiles").update({ full_name: u.name, onboarded_at: new Date().toISOString() }).eq("id", data.user.id);
  return data.user.id;
}
async function workspaceAs(u: Persona, name: string, starter: string, icon: string, color: string, lists: string[]) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: u.email, password: u.password });
  const { data, error } = await c.rpc("create_workspace", { p_name: name, p_description: null, p_starter: starter, p_icon: icon, p_color: color, p_lists: lists });
  if (error) throw new Error(error.code);
  return data as string;
}
async function login(u: Persona, width = 1280, height = 900) {
  await b.send("Network.clearBrowserCookies");
  await b.viewport(width, height);
  await b.goto(`${BASE}/login`);
  await b.fill({ email: u.email, password: u.password });
  await b.clickSubmit("password");
  await b.waitFor(`location.pathname === "/" && document.body.innerText.includes(${JSON.stringify(u.name.split(" ")[0])})`, 15_000);
}
const waitText = (s: string, timeout = 10_000) => b.waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(s.toLowerCase())})`, timeout);
const shot = async (name: string) => {
  if (SHOTS) await b.screenshot(`${SHOTS}/m3-${name}.png`);
};
/** Type, wait until the form holds `title`, press Add, wait until the box is cleared. */
async function add(text: string, title: string) {
  await b.typeInto(QA, text);
  await b.waitFor(`(() => { const i = [...document.querySelectorAll(${JSON.stringify(QA)})].find((e) => e.getClientRects().length); return i && i.form.querySelector('input[name="title"]').value === ${JSON.stringify(title)}; })()`);
  await b.clickText("Add", "button");
  await b.waitFor(`(() => { const i = [...document.querySelectorAll(${JSON.stringify(QA)})].find((e) => e.getClientRects().length); return i && i.value === ""; })()`, 15_000);
}
async function chooseType(label: string) {
  await b.clickText(label, "button[role=radio]");
  await b.waitFor(`[...document.querySelectorAll("button[role=radio]")].some((e) => e.getClientRects().length && e.getAttribute("aria-checked") === "true" && e.innerText.includes(${JSON.stringify(label)}))`);
}
/** Poll until `check` passes (the UI finished saving), or fail with the last error. */
async function eventually(check: () => Promise<void>, timeout = 10_000) {
  const end = Date.now() + timeout;
  for (;;) {
    try {
      return await check();
    } catch (e) {
      if (Date.now() > end) throw e;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}
async function row(title: string) {
  const { data } = await admin.from("activities").select("*").eq("title", title).eq("owner_id", ids.current);
  expect(data, `exactly one "${title}"`).toHaveLength(1);
  return data![0];
}

beforeAll(async () => {
  await cleanupStaleTestUsers();
  for (const [k, u] of Object.entries(U)) ids[k] = await readyUser(u);
  b = await Browser.launch();
}, 60_000);

afterAll(async () => {
  await b?.close();
  for (const k of Object.keys(U)) {
    if (!ids[k]) continue;
    const { error } = await admin.auth.admin.deleteUser(ids[k]);
    expect(error, `deleting test user ${k}`).toBeNull(); // account deletion must work (M2 bug fixed in M3)
  }
});

/* ============================================================================ */
describe("Test A — secondary-school student (phone)", () => {
  it("adds homework in the School workspace, sees it in My Day, completes it", async () => {
    ids.current = ids.student;
    await login(U.student, 390, 844);
    await b.clickText("School");
    await waitText("Here is your new workspace");
    await b.clickText("Create workspace");
    await b.waitFor(`location.pathname.startsWith("/w/")`, 15_000);
    ids.school = (await b.url()).split("/")[2].split("?")[0];
    await add("Algebra worksheet tomorrow", "Algebra worksheet");
    await waitText("Algebra worksheet");
    await shot("A1-school-workspace");
    expect((await row("Algebra worksheet")).activity_date).toBe(addDays(today(), 1));

    await b.goto(`${BASE}/`);
    await waitText("Coming up");
    const text = await b.text();
    expect(text).toContain("Algebra worksheet");
    expect(text).toContain("Tomorrow");
    expect(text).toContain("School"); // where it comes from
    await b.clickText("Mark “Algebra worksheet” as done");
    await waitText("Done today", 15_000);
    await shot("A2-my-day-completed");
    await eventually(async () => expect((await row("Algebra worksheet")).status).toBe("done"));
  }, 90_000);
});

/* ============================================================================ */
describe("Test B — university student (deadline in the weekly schedule, timezone)", () => {
  it("creates an assignment deadline and sees it on the right day of the week", async () => {
    ids.current = ids.uni;
    ids.uniWs = await workspaceAs(U.uni, "University", "university", "graduation", "lilac", ["Assignments"]);
    await login(U.uni);
    await chooseType("Deadline");
    const due = addDays(today(), 3);
    await b.typeInto("form input[type=date]", due);
    await b.clickText("More options");
    await b.typeInto("form select", ids.uniWs); // "Where does it belong?" → University
    await add("Submit networking coursework", "Submit networking coursework");
    const r = await row("Submit networking coursework");
    expect(r).toMatchObject({ type: "deadline", activity_date: due, workspace_id: ids.uniWs, time_zone: ZONE, status: "todo" });

    await b.goto(`${BASE}/schedule?view=week&date=${due}`);
    await waitText("Times are shown in your timezone: Africa/Dar es Salaam.");
    const days = weekDates(due);
    const col = days.indexOf(due);
    const inColumn = await b.eval<boolean>(`[...document.querySelectorAll("ol > li")][${col}].innerText.includes("Submit networking coursework")`);
    expect(inColumn).toBe(true);
    await shot("B1-week-schedule");

    await b.goto(`${BASE}/`);
    await waitText("Submit networking coursework");
    const text = await b.text();
    expect(text).toContain("Deadline");
    expect(text).toContain("University");
  }, 60_000);

  it("an event's time follows the viewer's profile timezone", async () => {
    const d = addDays(today(), 2);
    await admin.from("activities").insert({ owner_id: ids.uni, workspace_id: ids.uniWs, type: "event", title: "Group study", activity_date: d, start_time: "09:00", end_time: "10:00", time_zone: ZONE });
    await b.goto(`${BASE}/schedule?view=day&date=${d}`);
    await waitText("09:00–10:00");
    await admin.from("profiles").update({ timezone: "Europe/London" }).eq("id", ids.uni);
    await b.goto(`${BASE}/schedule?view=day&date=${d}`);
    await waitText("Times are shown in your timezone: Europe/London.");
    await waitText("06:00–07:00"); // 09:00 Dar es Salaam (UTC+3) = 06:00 London (winter)
    await admin.from("profiles").update({ timezone: ZONE }).eq("id", ids.uni);
  }, 40_000);
});

/* ============================================================================ */
describe("Test C — teacher (timed activity, detail view, origin)", () => {
  it("schedules lesson preparation with a time; it is in My Day and opens its detail view", async () => {
    ids.current = ids.teacher;
    ids.teachWs = await workspaceAs(U.teacher, "Teaching", "teaching", "book", "sage", ["Lesson planning"]);
    await login(U.teacher);
    await b.goto(`${BASE}/w/${ids.teachWs}`);
    await chooseType("Event");
    await b.typeInto("form input[type=date]", today());
    const times = await b.eval<number>(`[...document.querySelectorAll("form input[type=time]")].filter((e) => e.getClientRects().length).length`);
    expect(times).toBe(2);
    await b.eval(`(() => { const [s, e] = [...document.querySelectorAll("form input[type=time]")].filter((x) => x.getClientRects().length);
      const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
      set(s, "14:00"); set(e, "15:00"); })()`);
    await add("Lesson preparation", "Lesson preparation");
    expect(await row("Lesson preparation")).toMatchObject({ type: "event", start_time: "14:00:00", end_time: "15:00:00", workspace_id: ids.teachWs });

    await b.goto(`${BASE}/`);
    await waitText("Lesson preparation");
    expect(await b.text()).toContain("14:00–15:00");
    await shot("C1-my-day-event");
    await b.clickText("Lesson preparation", "a");
    await b.waitFor(`location.pathname.startsWith("/activities/")`);
    await waitText("Save changes");
    const detail = await b.text();
    expect(detail).toContain("EVENT"); // type (uppercase styling)
    expect(detail).toContain("14:00–15:00");
    expect(detail).toContain("Teaching");
    await shot("C2-detail");
    await b.clickText("Open workspace “Teaching”", "a");
    await b.waitFor(`location.pathname === "/w/${ids.teachWs}"`);
  }, 60_000);
});

/* ============================================================================ */
describe("Test D — shopkeeper (supplier meeting with a reminder)", () => {
  it("adds a supplier meeting tomorrow 10:00 with a reminder at 09:00", async () => {
    ids.current = ids.shop;
    ids.shopWs = await workspaceAs(U.shop, "My shop", "business", "store", "sand", ["Orders & suppliers"]);
    await login(U.shop, 390, 844);
    await b.goto(`${BASE}/w/${ids.shopWs}`);
    await chooseType("Event");
    const tomorrow = addDays(today(), 1);
    await b.typeInto("form input[type=date]", tomorrow);
    await b.typeInto("form input[type=time]", "10:00");
    await b.clickText("More options");
    await b.typeInto("form input[type=datetime-local]", `${tomorrow}T09:00`);
    await add("Meeting with Azam supplier", "Meeting with Azam supplier");
    const r = await row("Meeting with Azam supplier");
    expect(r).toMatchObject({ type: "event", activity_date: tomorrow, start_time: "10:00:00", reminder_state: "scheduled" });
    expect(new Date(r.remind_at).toISOString()).toBe(new Date(`${tomorrow}T06:00:00Z`).toISOString()); // 09:00 in Dar es Salaam

    await b.goto(`${BASE}/schedule?view=day&date=${tomorrow}`);
    await waitText("Meeting with Azam supplier");
    expect(await b.text()).toContain("10:00");
    await shot("D1-schedule-day-mobile");
    await b.clickText("Meeting with Azam supplier", "a");
    await waitText("Will show at");
    expect(await b.text()).toContain(`${tomorrow} 09:00`);
  }, 60_000);
});

/* ============================================================================ */
describe("Test E — ordinary user without any workspace (personal reminder)", () => {
  it("creates a personal reminder, gets it in NIGHTFALL when due, completes it; cancels another", async () => {
    ids.current = ids.person;
    await login(U.person, 390, 844);
    await waitText("Welcome to NIGHTFALL"); // no workspace yet — and quick add still works
    await chooseType("Reminder");
    await waitText("NIGHTFALL shows your reminders here");
    const nowLocal = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() - 60_000));
    await b.typeInto("form input[type=time]", nowLocal);
    await add("Call grandmother Zawadi", "Call grandmother Zawadi");
    const r = await row("Call grandmother Zawadi");
    expect(r).toMatchObject({ type: "reminder", workspace_id: null, reminder_state: "scheduled" });

    await b.goto(`${BASE}/`); // the bell checks on load
    await b.waitFor(`!!document.querySelector('button[aria-label="Open reminders (1)"]')`, 15_000);
    await b.clickText("Open reminders (1)", "button");
    await waitText("Call grandmother Zawadi");
    await shot("E1-reminder-bell-mobile");
    expect((await row("Call grandmother Zawadi")).reminder_state).toBe("delivered");
    expect(await b.text()).toContain("Personal"); // it lives in no workspace
    await b.clickText("Done", "button");
    await b.waitFor(`!!document.querySelector('button[aria-label="Open reminders (0)"]')`, 15_000);
    await eventually(async () => expect((await row("Call grandmother Zawadi")).status).toBe("done"));

    // a second personal activity, cancelled from its detail view
    await b.goto(`${BASE}/`);
    await chooseType("Task");
    await add("Buy a new phone charger", "Buy a new phone charger");
    await b.clickText("Buy a new phone charger", "a");
    await waitText("Save changes");
    await b.clickText("Cancelled", "button");
    await b.clickText("Save changes", "button");
    await waitText("Changes saved.");
    expect((await row("Buy a new phone charger")).status).toBe("cancelled");
    await b.goto(`${BASE}/`);
    await waitText("Good");
    expect(await b.visible('[aria-label="Mark “Buy a new phone charger” as done"]')).toBe(false); // no longer open
  }, 90_000);

  it("a repeating activity moves to its next date when completed", async () => {
    ids.current = ids.person;
    await admin.from("activities").insert({ owner_id: ids.person, type: "task", title: "Water the plants", activity_date: today(), repeat: "daily", time_zone: ZONE });
    await b.goto(`${BASE}/`);
    await b.clickText("Mark “Water the plants” as done");
    await eventually(async () => expect(await row("Water the plants")).toMatchObject({ status: "todo", activity_date: addDays(today(), 1), completed_count: 1 }));
  }, 40_000);
});

/* ============================================================================ */
describe("Test F — privacy between independent accounts", () => {
  it("the attacker cannot see others' personal or workspace activities in any page", async () => {
    const jar = new Jar();
    expect((await submit("/login", "$ACTION_KEY", { email: U.attacker.email, password: U.attacker.password, next: "" }, jar)).status).toBe(303);
    const victimPersonal = (await admin.from("activities").select("id").eq("owner_id", ids.person).eq("title", "Call grandmother Zawadi").single()).data!.id;
    const victimWs = (await admin.from("activities").select("id").eq("workspace_id", ids.shopWs).eq("title", "Meeting with Azam supplier").single()).data!.id;
    for (const id of [victimPersonal, victimWs]) {
      const page = await get(`/activities/${id}`, jar);
      expect(page.html).toContain("NEXT_HTTP_ERROR_FALLBACK;404");
      expect(page.html).not.toContain("Call grandmother Zawadi");
      expect(page.html).not.toContain("Meeting with Azam supplier");
    }
    const SECRETS = ["Call grandmother Zawadi", "Meeting with Azam supplier", "Lesson preparation", "Submit networking coursework", "Algebra worksheet"];
    // a secret must not be ordinary interface text, or this check would prove nothing
    for (const secret of SECRETS) expect(JSON.stringify([en, sw])).not.toContain(secret);
    for (const path of ["/", "/activities", "/schedule?view=week", `/schedule?view=day&date=${addDays(today(), 1)}`, `/w/${ids.shopWs}`]) {
      const page = await get(path, jar);
      for (const secret of SECRETS) expect(page.html, `${path}: ${secret}`).not.toContain(secret);
    }
  }, 40_000);

  it("tampered forms and direct API calls cannot read, change or delete others' activities", async () => {
    const jar = new Jar();
    await submit("/login", "$ACTION_KEY", { email: U.attacker.email, password: U.attacker.password, next: "" }, jar);
    const before = (await admin.from("activities").select("id").eq("workspace_id", ids.shopWs)).data!.length;
    await submit("/activities", "workspaceId", { type: "task", title: "Injected", workspaceId: ids.shopWs, listId: "", date: "", startTime: "", endTime: "", remindAt: "", priority: "normal", repeat: "none", repeatUntil: "" }, jar);
    expect((await admin.from("activities").select("id").eq("workspace_id", ids.shopWs)).data!.length).toBe(before);

    const x = await userClient(U.attacker.email, U.attacker.password);
    const victim = (await admin.from("activities").select("id, title").eq("owner_id", ids.teacher).eq("title", "Lesson preparation").single()).data!;
    expect((await x.client.from("activities").select("id")).data).toEqual([]);
    expect((await x.client.from("activities").update({ title: "pwned" }).eq("id", victim.id).select()).data).toEqual([]);
    expect((await x.client.from("activities").delete().eq("id", victim.id).select()).data).toEqual([]);
    expect((await x.client.rpc("complete_activity", { p_id: victim.id })).error).not.toBeNull();
    expect((await x.client.from("activities").insert({ title: "x", workspace_id: ids.teachWs })).error?.code).toBe("42501");
    expect((await admin.from("activities").select("title, status").eq("id", victim.id).single()).data).toEqual({ title: "Lesson preparation", status: "todo" });
  }, 40_000);

  it("a reminder is delivered exactly once, even when two devices check at the same moment", async () => {
    const shop = await userClient(U.shop.email, U.shop.password);
    const shop2 = await userClient(U.shop.email, U.shop.password);
    await admin.from("activities").insert({ owner_id: ids.shop, type: "reminder", title: "Pay supplier", activity_date: today(), start_time: "00:00", remind_at: new Date(Date.now() - 60_000).toISOString(), time_zone: ZONE });
    const [a, c] = await Promise.all([shop.client.rpc("claim_due_reminders"), shop2.client.rpc("claim_due_reminders")]);
    const claimed = [...((a.data as string[]) ?? []), ...((c.data as string[]) ?? [])];
    const payId = (await admin.from("activities").select("id").eq("owner_id", ids.shop).eq("title", "Pay supplier").single()).data!.id;
    expect(claimed.filter((id) => id === payId)).toHaveLength(1);
    const x = await userClient(U.attacker.email, U.attacker.password);
    expect((await x.client.rpc("claim_due_reminders")).data).toEqual([]); // never someone else's
  }, 30_000);
});
