import { describe, expect, it } from "vitest";
import { csvObjects, parseCsv, toCsv } from "./csv";
import { rowToPayload } from "./question-csv";

describe("csv", () => {
  it("parses quotes, escaped quotes, newlines and BOM", () => {
    const rows = parseCsv('\uFEFFa,b,c\r\n"x, y","he said ""hi""","multi\nline"\n');
    expect(rows).toEqual([["a", "b", "c"], ["x, y", 'he said "hi"', "multi\nline"]]);
  });
  it("round-trips and neutralises formulas", () => {
    const out = toCsv([["a", "=SUM(1)", 'q"t']]);
    expect(parseCsv(out)).toEqual([["a", "'=SUM(1)", 'q"t']]);
  });
  it("maps headers to objects", () => {
    expect(csvObjects("ID,Name\n1,Ana\n")).toEqual([{ id: "1", name: "Ana" }]);
  });
});

describe("rowToPayload", () => {
  const cats = new Map([["speed", "c1"]]);
  const base = { category_slug: "speed", prompt_mk: "Прашање?", answer1_mk: "Да", answer2_mk: "Не", correct: "2" };
  it("builds a draft payload", () => {
    const r = rowToPayload(base, cats);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.payload.status).toBe("draft");
      expect(r.payload.answers.map((a) => a.is_correct)).toEqual([false, true]);
      expect(r.payload.multiple_correct).toBe(false);
    }
  });
  it("detects multi-answer and rejects bad references", () => {
    const multi = rowToPayload({ ...base, correct: "1;2" }, cats);
    expect(multi.ok && multi.payload.multiple_correct).toBe(true);
    expect(rowToPayload({ ...base, correct: "3" }, cats).ok).toBe(false);
    expect(rowToPayload({ ...base, category_slug: "nope" }, cats).ok).toBe(false);
    expect(rowToPayload({ ...base, answer2_mk: "" }, cats).ok).toBe(false);
  });
});
