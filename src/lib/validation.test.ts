import { describe, expect, it } from "vitest";
import { registerSchema, safeNext } from "./validation";

describe("safeNext", () => {
  it("allows relative paths only", () => {
    expect(safeNext("/app/exam")).toBe("/app/exam");
    expect(safeNext("//evil.com")).toBe("/app");
    expect(safeNext("https://evil.com")).toBe("/app");
    expect(safeNext("/\\evil.com")).toBe("/app");
    expect(safeNext(undefined)).toBe("/app");
  });
});

describe("registerSchema", () => {
  const base = { fullName: "Ана", email: "a@b.mk", password: "longenough", confirm: "longenough", terms: true as const };
  it("accepts valid input", () => expect(registerSchema.safeParse(base).success).toBe(true));
  it("requires matching passwords", () => {
    const r = registerSchema.safeParse({ ...base, confirm: "different" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("errPasswordsMatch");
  });
  it("requires terms", () => expect(registerSchema.safeParse({ ...base, terms: false }).success).toBe(false));
});
