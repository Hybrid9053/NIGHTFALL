import { describe, expect, it } from "vitest";
import { en } from "./en";
import { format, getDictionary, isLocale, locales } from "./index";
import { sw } from "./sw";

function keyPaths(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keyPaths(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}
function placeholders(s: string) {
  return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}
function valueAt(obj: unknown, path: string): string {
  return path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj) as string;
}

describe("i18n", () => {
  it("Swahili has exactly the same keys as English", () => {
    expect(keyPaths(sw).sort()).toEqual(keyPaths(en).sort());
  });

  it("no translation is empty and placeholders match", () => {
    for (const path of keyPaths(en)) {
      const s = valueAt(sw, path);
      expect(s.trim().length, path).toBeGreaterThan(0);
      expect(placeholders(s), path).toEqual(placeholders(valueAt(en, path)));
    }
  });

  it("supports en and sw", () => {
    expect(locales).toEqual(["en", "sw"]);
    expect(isLocale("sw")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(getDictionary("sw").nav.dashboard).toBe("Dashibodi");
  });

  it("format() fills placeholders and leaves unknown ones visible", () => {
    expect(format("Coming in {milestone}", { milestone: "M2" })).toBe("Coming in M2");
    expect(format("Hi {name}", {})).toBe("Hi {name}");
  });
});
