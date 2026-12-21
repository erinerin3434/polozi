/**
 * Exam readiness — computed ONLY from the student's own answers. Methodology (shown to the student):
 *   accuracy A  = share of correct answers among the last RECENT answers
 *   coverage C  = share of topics (with published questions) where the student answered ≥ PER_TOPIC questions
 *   exams    E  = average score % of the last 3 submitted mock exams
 *   readiness   = W.a·A + W.c·C + W.e·E          (with mock exams)
 *               = W2.a·A + W2.c·C                (without mock exams)
 * No score is shown until the student has answered at least MIN_ANSWERS questions.
 */
export const READINESS = {
  MIN_ANSWERS: 50,
  RECENT: 100,
  PER_TOPIC: 10,
  W: { a: 0.5, c: 0.2, e: 0.3 },
  W2: { a: 0.7, c: 0.3 },
} as const;

export interface ReadinessInput {
  totalAnswered: number;
  recentAnswers: boolean[]; // most recent first
  topicAnswered: number[]; // answered count per topic that has published questions
  recentExamPercents: number[]; // most recent first
}

export type Readiness =
  | { available: false; answered: number; min: number }
  | { available: true; score: number; accuracy: number; coverage: number; exams: number | null; level: "low" | "mid" | "high" };

export function computeReadiness(i: ReadinessInput): Readiness {
  if (i.totalAnswered < READINESS.MIN_ANSWERS || i.recentAnswers.length === 0) {
    return { available: false, answered: i.totalAnswered, min: READINESS.MIN_ANSWERS };
  }
  const recent = i.recentAnswers.slice(0, READINESS.RECENT);
  const accuracy = (recent.filter(Boolean).length / recent.length) * 100;
  const coverage = i.topicAnswered.length
    ? (i.topicAnswered.filter((n) => n >= READINESS.PER_TOPIC).length / i.topicAnswered.length) * 100
    : 0;
  const exams3 = i.recentExamPercents.slice(0, 3);
  const exams = exams3.length ? exams3.reduce((a, b) => a + b, 0) / exams3.length : null;
  const raw = exams === null
    ? READINESS.W2.a * accuracy + READINESS.W2.c * coverage
    : READINESS.W.a * accuracy + READINESS.W.c * coverage + READINESS.W.e * exams;
  const score = Math.round(Math.max(0, Math.min(100, raw)));
  return {
    available: true, score, accuracy: Math.round(accuracy), coverage: Math.round(coverage),
    exams: exams === null ? null : Math.round(exams),
    level: score >= 85 ? "high" : score >= 60 ? "mid" : "low",
  };
}

/** Consecutive days with activity, ending today or yesterday. Days are ISO dates (YYYY-MM-DD). */
export function computeStreak(activeDays: string[], today: string) {
  const set = new Set(activeDays);
  const dayMs = 864e5;
  const toDate = (s: string) => new Date(`${s}T00:00:00Z`).getTime();
  const fmt = (t: number) => new Date(t).toISOString().slice(0, 10);
  let cursor = toDate(today);
  if (!set.has(today)) cursor -= dayMs;
  let current = 0;
  while (set.has(fmt(cursor))) { current++; cursor -= dayMs; }

  const sorted = [...set].sort();
  let best = 0, run = 0, prev = -Infinity;
  for (const d of sorted) {
    const t = toDate(d);
    run = t - prev === dayMs ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return { current, best };
}
