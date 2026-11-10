/**
 * NIGHTFALL M1 — end-to-end identity & security tests against the REAL app + local Supabase.
 * Two independent users (A, B) are created through the real invitation flow, plus an invited
 * user (C) who never finishes registration. All users are deleted afterwards.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Browser } from "./browser";
import {
  admin,
  BASE,
  cleanupStaleTestUsers,
  clearMailbox,
  get,
  Jar,
  latestEmailLink,
  pathOf,
  publicClient,
  submit,
  submitCrossOrigin,
  userClient,
  visibleText,
} from "./helpers";

const run = Date.now().toString(36);
const A = { email: `alice.${run}@test.local`, name: "Alice Amani", password: "AlicePass2026x", locale: "en" };
const B = { email: `bakari.${run}@test.local`, name: "Bakari Juma", password: "BakariPass2026x", locale: "sw" };
const C = { email: `chausiku.${run}@test.local` };
const ids: Record<string, string> = {};

async function countAuthUsers() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  return data.users.length;
}

/** Full invitation flow through the app UI: email link → Continue → /register → dashboard. */
async function acceptInvitation(email: string, profile?: { name: string; password: string; locale: string }) {
  const { error } = await admin.auth.admin.inviteUserByEmail(email);
  if (error) throw new Error(`invite ${email}: ${error.code}`);
  const link = await latestEmailLink(email, "invite");
  const jar = new Jar();
  const confirmPath = pathOf(link.url)!;
  const cont = await submit(confirmPath, "token_hash", {}, jar);
  expect(cont.status).toBe(303);
  expect(pathOf(cont.location)).toBe("/register");
  expect(jar.hasSession()).toBe(true);
  if (!profile) return { jar, link };
  const reg = await submit("/register", "$ACTION_KEY", {
    fullName: profile.name,
    locale: profile.locale,
    password: profile.password,
    confirmPassword: profile.password,
  }, jar);
  expect(reg.status, visibleText(reg.html).slice(0, 300)).toBe(303);
  expect(pathOf(reg.location)).toBe("/");
  return { jar, link };
}

async function loginJar(email: string, password: string) {
  const jar = new Jar();
  const res = await submit("/login", "$ACTION_KEY", { email, password, next: "" }, jar);
  return { jar, res };
}

let browser: Browser;

/** Real headless Chrome with a fresh cookie state, optionally signed in with a jar's cookies. */
async function page(path: string, jar?: Jar) {
  await browser.send("Network.clearBrowserCookies");
  if (jar) await browser.setCookies(jar.cookies, BASE);
  await browser.goto(BASE + path);
  return browser;
}

beforeAll(async () => {
  await cleanupStaleTestUsers();
  await clearMailbox();
  browser = await Browser.launch();
}, 30_000);

afterAll(async () => {
  await browser?.close();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data.users) if (u.email?.endsWith(`${run}@test.local`)) await admin.auth.admin.deleteUser(u.id);
});

/* ======================================================================== */
describe("invite-only registration", () => {
  it("public self-registration is disabled", async () => {
    const before = await countAuthUsers();
    const { error } = await publicClient().auth.signUp({ email: `intruder.${run}@test.local`, password: "Intruder2026x" });
    expect(error?.code).toBe("signup_disabled");
    expect(await countAuthUsers()).toBe(before);
  });

  it("user A registers through a valid invitation (English)", async () => {
    const { jar } = await acceptInvitation(A.email, A);
    const home = await get("/", jar);
    expect(home.status).toBe(200);
    expect(visibleText(home.html)).toMatch(/Good (morning|afternoon|evening), Alice\./); // My Day greeting
  }, 30_000);

  it("user B registers through a valid invitation (Swahili) and sees Swahili UI", async () => {
    const { jar } = await acceptInvitation(B.email, B);
    const home = await get("/", jar);
    expect(home.status).toBe(200);
    expect(visibleText(home.html)).toMatch(/Habari za (asubuhi|mchana|jioni), Bakari\./);
    expect(visibleText(home.html)).toContain("Siku Yangu");
  }, 30_000);

  it("an invalid invitation token cannot create an account or a session", async () => {
    const before = await countAuthUsers();
    const jar = new Jar();
    const res = await submit(`/auth/confirm?token_hash=${"f".repeat(56)}&type=invite`, "token_hash", {}, jar);
    expect(res.status).toBe(303);
    expect(pathOf(res.location)).toBe("/auth/confirm?status=invalid");
    expect(jar.hasSession()).toBe(false);
    expect(await countAuthUsers()).toBe(before);
    const reg = await get("/register", jar);
    expect(reg.status).toBe(307);
    expect(pathOf(reg.location)).toBe("/login");
  });

  it("a malformed token or unsupported link type is rejected before reaching Supabase", async () => {
    for (const q of ["token_hash=%3Cscript%3E&type=invite", `token_hash=${"a".repeat(56)}&type=signup`, "type=invite"]) {
      const page = await get(`/auth/confirm?${q}`);
      expect(page.status).toBe(200);
      expect(visibleText(page.html)).toContain("This link is invalid or has expired");
    }
  });

  it("an invitation link can be used only once", async () => {
    const { link } = await acceptInvitation(C.email);
    const jar = new Jar();
    const again = await submit(pathOf(link.url)!, "token_hash", {}, jar);
    expect(pathOf(again.location)).toBe("/auth/confirm?status=invalid");
    expect(jar.hasSession()).toBe(false);
  }, 30_000);

  it("an invited user who has not finished registration cannot use the app", async () => {
    const { error } = await admin.auth.admin.inviteUserByEmail(`dalila.${run}@test.local`);
    expect(error).toBeNull();
    const link = await latestEmailLink(`dalila.${run}@test.local`, "invite");
    const jar = new Jar();
    await submit(pathOf(link.url)!, "token_hash", {}, jar);
    for (const p of ["/", "/settings"]) {
      const page = await get(p, jar);
      // Redirect happens inside the streamed (Suspense) section: no app content, redirect to /register.
      expect(page.html).toMatch(/\/register/);
      expect(visibleText(page.html)).not.toMatch(/Good (morning|afternoon|evening)/);
      expect(page.html).not.toContain("Sign out of all devices");
    }
  }, 30_000);
});

/* ======================================================================== */
describe("profile isolation (RLS through the public API, two real users)", () => {
  let a: Awaited<ReturnType<typeof userClient>>;
  let b: Awaited<ReturnType<typeof userClient>>;

  beforeAll(async () => {
    a = await userClient(A.email, A.password);
    b = await userClient(B.email, B.password);
    ids.a = a.userId;
    ids.b = b.userId;
  });

  it("A can read A's profile; B can read B's profile", async () => {
    const ra = await a.client.from("profiles").select("id, email, full_name, timezone, locale");
    expect(ra.error).toBeNull();
    expect(ra.data).toEqual([{ id: ids.a, email: A.email, full_name: A.name, timezone: "Africa/Dar_es_Salaam", locale: "en" }]);
    const rb = await b.client.from("profiles").select("id, full_name, locale");
    expect(rb.data).toEqual([{ id: ids.b, full_name: B.name, locale: "sw" }]);
  });

  it("A cannot read B's profile", async () => {
    const r = await a.client.from("profiles").select("*").eq("id", ids.b);
    expect(r.error).toBeNull();
    expect(r.data).toEqual([]);
  });

  it("A cannot modify B's profile", async () => {
    const r = await a.client.from("profiles").update({ full_name: "Hacked" }).eq("id", ids.b).select();
    expect(r.data).toEqual([]);
    const check = await b.client.from("profiles").select("full_name").single();
    expect(check.data?.full_name).toBe(B.name);
  });

  it("A cannot change a profile id, email or created_at, nor insert or delete profiles", async () => {
    expect((await a.client.from("profiles").update({ id: ids.b }).eq("id", ids.a)).error?.code).toBe("42501");
    expect((await a.client.from("profiles").update({ email: "x@test.local" }).eq("id", ids.a)).error?.code).toBe("42501");
    expect((await a.client.from("profiles").update({ created_at: "2000-01-01T00:00:00Z" }).eq("id", ids.a)).error?.code).toBe("42501");
    expect((await a.client.from("profiles").insert({ id: crypto.randomUUID(), email: "y@test.local" })).error?.code).toBe("42501");
    expect((await a.client.from("profiles").delete().eq("id", ids.a)).error?.code).toBe("42501");
  });

  it("anonymous (publishable key only) cannot read any profile", async () => {
    const r = await publicClient().from("profiles").select("*");
    expect(r.error?.code).toBe("42501");
  });
});

/* ======================================================================== */
describe("privilege escalation", () => {
  it("a user cannot use admin APIs with their own token", async () => {
    const { session } = await userClient(A.email, A.password);
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, authorization: `Bearer ${session.access_token}` },
    });
    expect([401, 403]).toContain(res.status);
  });

  it("writing 'role: admin' into user_metadata grants nothing (app_metadata unchanged)", async () => {
    const { client } = await userClient(A.email, A.password);
    const { data } = await client.auth.updateUser({ data: { role: "admin", is_admin: true } });
    expect(data.user?.app_metadata).toEqual({ provider: "email", providers: ["email"] });
    const r = await client.from("profiles").select("id");
    expect(r.data).toHaveLength(1); // still sees only their own row
  });

  it("users cannot call the security-definer trigger function or reach the auth schema", async () => {
    const { client } = await userClient(A.email, A.password);
    const rpc = await client.rpc("handle_new_auth_user");
    expect(rpc.error).not.toBeNull();
    const authSchema = await client.schema("auth").from("users").select("*");
    expect(authSchema.error).not.toBeNull();
  });

  it("a profile form post cannot target another user (injected id fields are ignored)", async () => {
    const { jar } = await loginJar(A.email, A.password);
    const b = await page("/settings", jar);
    await b.fill({ fullName: "Alice A. Amani", timezone: "Europe/London" });
    await b.eval(`(() => {
      const form = document.querySelector('[name="fullName"]').form;
      for (const [n, v] of [["id", "${ids.b}"], ["user_id", "${ids.b}"]]) {
        const i = document.createElement("input"); i.type = "hidden"; i.name = n; i.value = v; form.appendChild(i);
      }
    })()`);
    await b.clickSubmit("fullName");
    await b.waitFor(`document.body.innerText.includes("Profile saved.")`);
    const bc = await userClient(B.email, B.password);
    expect((await bc.client.from("profiles").select("full_name, timezone").single()).data).toEqual({ full_name: B.name, timezone: "Africa/Dar_es_Salaam" });
    const ac = await userClient(A.email, A.password);
    expect((await ac.client.from("profiles").select("full_name, timezone").single()).data).toEqual({ full_name: "Alice A. Amani", timezone: "Europe/London" });
  }, 30_000);
});

/* ======================================================================== */
describe("protected routes and sessions", () => {
  const protectedPaths = ["/", "/settings", "/workspaces", "/activities", "/schedule", "/design", "/register", "/reset-password"];

  it("unauthenticated visitors are redirected to /login on every protected page", async () => {
    for (const p of protectedPaths) {
      const res = await get(p);
      expect(res.status, p).toBe(307);
      expect(pathOf(res.location)?.startsWith("/login"), p).toBe(true);
    }
  });

  it("forged or tampered session cookies are rejected", async () => {
    const { session } = await userClient(A.email, A.password);
    const [h, p] = session.access_token.split(".");
    const tampered = JSON.stringify({ ...session, access_token: `${h}.${p}.${"x".repeat(43)}` });
    const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0];
    for (const value of ["garbage", `base64-${Buffer.from("{not json").toString("base64url")}`, `base64-${Buffer.from(tampered).toString("base64url")}`]) {
      const jar = new Jar();
      jar.cookies.set(`sb-${ref}-auth-token`, value);
      const res = await get("/settings", jar);
      expect(res.status).toBe(307);
      expect(pathOf(res.location)?.startsWith("/login")).toBe(true);
    }
  });

  it("login: wrong password shows a generic error and sets no session (real browser)", async () => {
    for (const email of [A.email, `nobody.${run}@test.local`]) {
      const b = await page("/login");
      await b.fill({ email, password: "WrongPassword123" });
      await b.clickSubmit("password");
      await b.waitFor(`document.body.innerText.includes("Incorrect email or password.")`); // same message: no enumeration
      const cookies = (await b.send("Network.getCookies", { urls: [BASE] })) as { cookies: Array<{ name: string }> };
      expect(cookies.cookies.some((c) => c.name.includes("auth-token"))).toBe(false);
    }
  }, 30_000);

  it("login: invalid email format is reported inline (real browser)", async () => {
    const b = await page("/login");
    await b.fill({ email: "not-an-email", password: "x" });
    await b.clickSubmit("password");
    await b.waitFor(`document.body.innerText.includes("Enter a valid email address.")`);
  }, 20_000);

  it("login sets a session and protected pages render only the signed-in user's data", async () => {
    const { jar, res } = await loginJar(A.email, A.password);
    expect(res.status).toBe(303);
    expect(pathOf(res.location)).toBe("/");
    const settings = await get("/settings", jar);
    expect(settings.status).toBe(200);
    expect(settings.html).toContain(A.email);
    expect(settings.html).not.toContain(B.email);
    expect(settings.html).not.toContain(B.name);
  });

  it("server actions reject cross-origin form posts", async () => {
    const { jar } = await loginJar(A.email, A.password);
    const res = await submitCrossOrigin("/settings", "$ACTION_KEY", { fullName: "CSRF", locale: "en", timezone: "UTC" }, jar);
    expect(res.status).toBeGreaterThanOrEqual(400);
    const a = await userClient(A.email, A.password);
    expect((await a.client.from("profiles").select("full_name").single()).data?.full_name).not.toBe("CSRF");
  });

  it("logout revokes the session: the old cookies no longer work", async () => {
    const { jar } = await loginJar(A.email, A.password);
    expect((await get("/", jar)).status).toBe(200);
    const stolen = jar.clone(); // a copy of the cookies, as an attacker might have
    const page = await get("/", jar);
    const signOutAction = page.html.match(/<form[^>]*>(?:(?!<\/form>)[\s\S])*?Sign out<\/button><\/form>/);
    expect(signOutAction).not.toBeNull();
    const actionId = signOutAction![0].match(/name="(\$ACTION_ID_[^"]+)"/)![1];
    const res = await submit("/", actionId, {}, jar);
    expect(res.status).toBe(303);
    expect(pathOf(res.location)).toBe("/login?notice=signed-out");
    expect(jar.hasSession()).toBe(false);
    const replay = await get("/settings", stolen);
    expect(replay.status).toBe(307);
    expect(pathOf(replay.location)?.startsWith("/login")).toBe(true);
  }, 30_000);

  it("'sign out of all devices' revokes every session of that user only", async () => {
    const one = await loginJar(B.email, B.password);
    const two = await loginJar(B.email, B.password);
    const other = await loginJar(A.email, A.password);
    const settings = await get("/settings", one.jar);
    const form = settings.html.match(/<form[^>]*>(?:(?!<\/form>)[\s\S])*?Toka kwenye vifaa vyote(?:(?!<\/form>)[\s\S])*?<\/form>/);
    expect(form, "Swahili sign-out-everywhere form").not.toBeNull();
    const actionId = form![0].match(/name="(\$ACTION_ID_[^"]+)"/)![1];
    const res = await submit("/settings", actionId, {}, one.jar);
    expect(res.status).toBe(303);
    expect((await get("/", two.jar)).status).toBe(307); // B's other device: revoked
    expect((await get("/", other.jar)).status).toBe(200); // A unaffected
  }, 30_000);

  it("an expired / invalid access token is rejected by the Auth server", async () => {
    const c = publicClient();
    expect((await c.auth.getUser("not-a-jwt")).error).not.toBeNull();
    const { session, client } = await userClient(A.email, A.password);
    await client.auth.signOut({ scope: "local" });
    expect((await publicClient().auth.getUser(session.access_token)).error).not.toBeNull();
    expect((await publicClient().auth.refreshSession({ refresh_token: session.refresh_token })).error?.code).toBe("refresh_token_not_found");
  });
});

/* ======================================================================== */
describe("password reset", () => {
  it("the reset request gives the same answer for unknown emails (no enumeration)", async () => {
    for (const email of [A.email, `ghost.${run}@test.local`]) {
      const b = await page("/forgot-password");
      await b.fill({ email });
      await b.clickSubmit("email");
      await b.waitFor(`document.body.innerText.includes("If an account exists for that address, a reset link is on its way.")`);
    }
  }, 30_000);

  it("a normal session cannot change the password without the recovery link", async () => {
    const { jar } = await loginJar(A.email, A.password);
    const b = await page("/reset-password", jar);
    await b.fill({ password: "Sneaky2026pass", confirmPassword: "Sneaky2026pass" });
    await b.clickSubmit("password");
    await b.waitFor(`document.body.innerText.includes("Your session has expired. Please open the link from your email again.")`);
    await expect(userClient(A.email, "Sneaky2026pass")).rejects.toThrow();
  }, 30_000);

  it("the recovery link sets a new password and signs out other sessions", async () => {
    const otherDevice = await loginJar(A.email, A.password);
    const link = await latestEmailLink(A.email, "recovery");
    const jar = new Jar();
    const cont = await submit(pathOf(link.url)!, "token_hash", {}, jar);
    expect(pathOf(cont.location)).toBe("/reset-password");

    const b = await page("/reset-password", jar);
    await b.fill({ password: "short", confirmPassword: "short" });
    await b.clickSubmit("password");
    await b.waitFor(`document.body.innerText.includes("Password must be at least 10 characters.")`);
    await b.fill({ password: "abcdefghijklm", confirmPassword: "abcdefghijklm" });
    await b.clickSubmit("password");
    await b.waitFor(`document.body.innerText.includes("Password must include both letters and numbers.")`);
    await b.fill({ password: "AliceNewPass2027y", confirmPassword: "AliceNewPass2027z" });
    await b.clickSubmit("password");
    await b.waitFor(`document.body.innerText.includes("The passwords do not match.")`);

    const oldPassword = A.password;
    const newPassword = "AliceNewPass2027y";
    await b.fill({ password: newPassword, confirmPassword: newPassword });
    await b.clickSubmit("password");
    await b.waitFor(`location.search.includes("notice=password-updated")`);
    A.password = newPassword; // the change is committed at this point
    await b.waitFor(`document.body.innerText.includes("Your password has been changed.")`);

    expect((await get("/", otherDevice.jar)).status).toBe(307); // other session revoked
    await expect(userClient(A.email, oldPassword)).rejects.toThrow(); // old password no longer works
    await expect(userClient(A.email, newPassword)).resolves.toBeTruthy();
  }, 45_000);
});

/* ======================================================================== */
describe("language", () => {
  it("signed-out language choice is remembered in a cookie", async () => {
    const jar = new Jar();
    const page = await get("/login", jar);
    const form = page.html.match(/<form[^>]*aria-label="Change language"[^>]*>[\s\S]*?<\/form>/)![0];
    const actionId = form.match(/name="(\$ACTION_ID_[^"]+)"/)![1];
    const res = await submit("/login", actionId, { locale: "sw" }, jar);
    expect(res.status).toBe(200);
    expect(jar.cookies.get("nf_locale")).toBe("sw");
    const again = await get("/login", jar);
    expect(visibleText(again.html)).toContain("Karibu tena NIGHTFALL.");
  });

  it("signed-in language choice is saved to the profile and applied on next login", async () => {
    const { jar } = await loginJar(A.email, A.password);
    const page = await get("/", jar);
    const form = page.html.match(/<form[^>]*aria-label="Change language"[^>]*>[\s\S]*?<\/form>/)![0];
    const actionId = form.match(/name="(\$ACTION_ID_[^"]+)"/)![1];
    await submit("/", actionId, { locale: "sw" }, jar);
    const { client } = await userClient(A.email, A.password);
    expect((await client.from("profiles").select("locale").single()).data?.locale).toBe("sw");
    const fresh = await loginJar(A.email, A.password); // new browser, no cookie
    const home = await get("/", fresh.jar);
    expect(visibleText(home.html)).toMatch(/Habari za (asubuhi|mchana|jioni), Alice\./);
    expect(fresh.jar.cookies.get("nf_locale")).toBe("sw");
  }, 30_000);
});
