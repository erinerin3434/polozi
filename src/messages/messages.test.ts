import { describe, expect, it } from "vitest";
import en from "./en.json";
import mk from "./mk.json";
import sq from "./sq.json";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("message catalogues", () => {
  const base = keys(en).sort();
  it.each([["mk", mk], ["sq", sq]])("%s has exactly the same keys as en", (_, cat) => {
    expect(keys(cat).sort()).toEqual(base);
  });
  it("placeholders match across locales", () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort().join(",");
    const get = (o: object, path: string) => path.split(".").reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[k], o) as string;
    for (const k of base) {
      for (const cat of [mk, sq]) {
        const v = get(cat, k);
        if (v === "") continue;
        expect(ph(v), k).toBe(ph(get(en, k)));
      }
    }
  });
});
