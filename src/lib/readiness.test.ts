import { describe, expect, it } from "vitest";
import { computeReadiness, computeStreak, READINESS } from "./readiness";
import { recommend } from "./recommend";

describe("computeReadiness", () => {
  it("withholds a score until enough answers exist", () => {
    const r = computeReadiness({ totalAnswered: 49, recentAnswers: Array(49).fill(true), topicAnswered: [49], recentExamPercents: [] });
    expect(r.available).toBe(false);
  });
  it("uses 70/30 weighting without exams", () => {
    const recent = [...Array(80).fill(true), ...Array(20).fill(false)];
    const r = computeReadiness({ totalAnswered: 100, recentAnswers: recent, topicAnswered: [10, 10, 0, 0], recentExamPercents: [] });
    expect(r).toMatchObject({ available: true, accuracy: 80, coverage: 50, exams: null, score: Math.round(0.7 * 80 + 0.3 * 50) });
  });
  it("includes the average of the last 3 exams", () => {
    const r = computeReadiness({ totalAnswered: 200, recentAnswers: Array(150).fill(true), topicAnswered: [20, 20], recentExamPercents: [90, 60, 75, 0] });
    expect(r).toMatchObject({ accuracy: 100, coverage: 100, exams: 75, score: Math.round(0.5 * 100 + 0.2 * 100 + 0.3 * 75) });
  });
  it("only looks at the most recent answers", () => {
    const recent = [...Array(READINESS.RECENT).fill(true), ...Array(500).fill(false)];
    const r = computeReadiness({ totalAnswered: 600, recentAnswers: recent, topicAnswered: [600], recentExamPercents: [] });
    expect(r.available && r.accuracy).toBe(100);
  });
});

describe("computeStreak", () => {
  it("counts consecutive days ending today or yesterday", () => {
    expect(computeStreak(["2026-12-19", "2026-12-20", "2026-12-21"], "2026-12-21").current).toBe(3);
    expect(computeStreak(["2026-12-19", "2026-12-20"], "2026-12-21").current).toBe(2);
    expect(computeStreak(["2026-12-18"], "2026-12-21").current).toBe(0);
  });
  it("computes the best streak", () => {
    expect(computeStreak(["2026-11-01", "2026-11-02", "2026-11-03", "2026-12-21"], "2026-12-21").best).toBe(3);
  });
});

describe("recommend", () => {
  const topics = [
    { id: "s", slug: "traffic-signs", name: "Signs", published: 5, answered: 0, correct: 0 },
    { id: "r", slug: "right-of-way", name: "Right of way", published: 4, answered: 0, correct: 0 },
  ];
  it("starts new students with traffic signs", () => {
    expect(recommend({ topics, openMistakes: 0, isPremium: false, readinessScore: null, daysSinceLastExam: null }))
      .toEqual({ kind: "start", href: "/app/practice/new?category=s" });
  });
  it("prioritises the weakest topic", () => {
    const t = [{ ...topics[0], answered: 10, correct: 9 }, { ...topics[1], answered: 10, correct: 4 }];
    expect(recommend({ topics: t, openMistakes: 0, isPremium: false, readinessScore: null, daysSinceLastExam: null }).kind).toBe("weak");
  });
});
