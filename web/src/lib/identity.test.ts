import { describe, expect, it } from "vitest";
import { isAuthFlowPath, isPublicPath, safeNextPath } from "./auth-routes";
import { authErrorKey } from "./form-state";
import { formatDate, initials } from "./format";
import {
  cleanText,
  emailSchema,
  fieldErrors,
  isValidTimezone,
  loginSchema,
  newPasswordSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from "./validation";

describe("route classification", () => {
  it("only login, forgot-password and the email-link page are public", () => {
    for (const p of ["/login", "/forgot-password", "/auth/confirm"]) expect(isPublicPath(p)).toBe(true);
    for (const p of ["/", "/settings", "/register", "/reset-password", "/design", "/workspaces", "/loginx", "/auth"])
      expect(isPublicPath(p), p).toBe(false);
  });
  it("the local-only prototype is reachable without a session", () => {
    for (const p of ["/prototype", "/prototype/assistant"]) expect(isPublicPath(p), p).toBe(true);
    expect(isPublicPath("/prototypex")).toBe(false);
  });
  it("register and reset-password are auth-flow pages that still need a session", () => {
    expect(isAuthFlowPath("/register")).toBe(true);
    expect(isAuthFlowPath("/reset-password")).toBe(true);
    expect(isPublicPath("/register")).toBe(false);
  });
  it("safeNextPath blocks open redirects", () => {
    expect(safeNextPath("/settings")).toBe("/settings");
    expect(safeNextPath("/settings?tab=1")).toBe("/settings?tab=1");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "evil", "/x\r\nSet-Cookie: a=b", "", undefined, null])
      expect(safeNextPath(bad as string)).toBe("/");
  });
});

describe("validation", () => {
  it("normalises emails and rejects invalid ones", () => {
    expect(emailSchema.parse("  Ibrahim@Example.COM ")).toBe("ibrahim@example.com");
    for (const bad of ["", "nope", "a@", "@b.com", `${"x".repeat(250)}@a.com`]) expect(emailSchema.safeParse(bad).success, bad).toBe(false);
  });

  it("new passwords: ≥10 chars, letters and digits, ≤72 bytes", () => {
    expect(newPasswordSchema.safeParse("abcdefghij1").success).toBe(true);
    expect(newPasswordSchema.safeParse("Mwanafunzi2026").success).toBe(true);
    const short = newPasswordSchema.safeParse("abc123");
    expect(short.success || short.error.issues[0].message).toBe("passwordTooShort");
    const noDigit = newPasswordSchema.safeParse("abcdefghijklmn");
    expect(noDigit.success || noDigit.error.issues[0].message).toBe("passwordWeak");
    const noLetter = newPasswordSchema.safeParse("12345678901");
    expect(noLetter.success || noLetter.error.issues[0].message).toBe("passwordWeak");
    expect(newPasswordSchema.safeParse(`a1${"x".repeat(71)}`).success).toBe(false);
  });

  it("login never applies password-strength rules (no policy disclosure)", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("password confirmation must match (register and reset)", () => {
    const r = resetPasswordSchema.safeParse({ password: "abcdefghij1", confirmPassword: "abcdefghij2" });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error)).toEqual({ confirmPassword: "passwordMismatch" });
    const ok = registerSchema.safeParse({ fullName: "Ibrahim", locale: "sw", password: "abcdefghij1", confirmPassword: "abcdefghij1" });
    expect(ok.success).toBe(true);
  });

  it("cleans names: strips control/zero-width/bidi characters, collapses whitespace, max 100", () => {
    expect(cleanText("  Ibra\u0000him ‮  Ali​ ")).toBe("Ibrahim Ali");
    expect(profileSchema.safeParse({ fullName: "   ", locale: "en", timezone: "UTC" }).success).toBe(false);
    expect(profileSchema.safeParse({ fullName: "x".repeat(101), locale: "en", timezone: "UTC" }).success).toBe(false);
  });

  it("only en/sw locales and real IANA timezones are accepted", () => {
    expect(profileSchema.safeParse({ fullName: "A", locale: "fr", timezone: "UTC" }).success).toBe(false);
    expect(isValidTimezone("Africa/Dar_es_Salaam")).toBe(true);
    expect(isValidTimezone("Mars/Olympus")).toBe(false);
    expect(isValidTimezone("'; drop table profiles; --")).toBe(false);
  });
});

describe("error mapping", () => {
  it("maps Supabase codes to safe messages and hides unknown errors", () => {
    expect(authErrorKey("invalid_credentials")).toBe("invalidCredentials");
    expect(authErrorKey("over_request_rate_limit")).toBe("rateLimited");
    expect(authErrorKey(undefined, 429)).toBe("rateLimited");
    expect(authErrorKey("same_password")).toBe("passwordSame");
    expect(authErrorKey("user_not_found")).toBe("generic"); // never reveal whether an account exists
    expect(authErrorKey("unexpected_failure", 500)).toBe("generic");
  });
});

describe("formatting", () => {
  it("initials", () => {
    expect(initials("Ibrahim Ali Hassan")).toBe("IH");
    expect(initials("ibrahim.ali@zanhybrid.co.tz")).toBe("IA");
    expect(initials("")).toBe("?");
  });
  it("formatDate localises and falls back safely", () => {
    expect(formatDate("2026-11-10T03:00:00Z", "en", "Africa/Dar_es_Salaam")).toMatch(/10 November 2026/);
    expect(formatDate("2026-11-10T03:00:00Z", "en", "Not/AZone")).toBe("2026-11-10");
  });
});
