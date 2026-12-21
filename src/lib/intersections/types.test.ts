import { describe, expect, it } from "vitest";
import { isCorrectOrder } from "./types";
import { vehiclePath } from "./geometry";

describe("isCorrectOrder", () => {
  it("requires sequence across groups", () => {
    expect(isCorrectOrder(["C", "A", "B"], [["C"], ["A"], ["B"]])).toBe(true);
    expect(isCorrectOrder(["A", "C", "B"], [["C"], ["A"], ["B"]])).toBe(false);
  });
  it("allows any order inside a group", () => {
    expect(isCorrectOrder(["B", "A"], [["A", "B"]])).toBe(true);
    expect(isCorrectOrder(["A", "B", "C"], [["B", "A"], ["C"]])).toBe(true);
    expect(isCorrectOrder(["A", "C", "B"], [["B", "A"], ["C"]])).toBe(false);
  });
  it("rejects incomplete answers", () => {
    expect(isCorrectOrder(["A"], [["A"], ["B"]])).toBe(false);
  });
});

describe("vehiclePath", () => {
  it("draws straight paths with a line and turns with a curve", () => {
    expect(vehiclePath("S", "N")).not.toContain("Q");
    expect(vehiclePath("S", "E")).toContain("Q");
  });
});
