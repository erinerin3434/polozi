export interface TopicStat { id: string; slug: string; name: string; published: number; answered: number; correct: number }

export type Recommendation =
  | { kind: "start"; href: string }
  | { kind: "mistakes"; count: number; href: string }
  | { kind: "weak"; topic: string; acc: number; href: string }
  | { kind: "untouched"; topic: string; href: string }
  | { kind: "exam"; href: string };

export function recommend(opts: {
  topics: TopicStat[]; openMistakes: number; isPremium: boolean; readinessScore: number | null; daysSinceLastExam: number | null;
}): Recommendation {
  const topics = opts.topics.filter((t) => t.published > 0);
  const total = topics.reduce((a, t) => a + t.answered, 0);
  const signs = topics.find((t) => t.slug === "traffic-signs");
  if (total === 0) return { kind: "start", href: signs ? `/app/practice/new?category=${signs.id}` : "/app/learn" };
  if (opts.isPremium && opts.openMistakes >= 5) return { kind: "mistakes", count: opts.openMistakes, href: "/app/practice/new?mode=mistakes" };
  const weak = topics
    .filter((t) => t.answered >= 5)
    .map((t) => ({ ...t, acc: Math.round((t.correct / t.answered) * 100) }))
    .sort((a, b) => a.acc - b.acc)[0];
  if (weak && weak.acc < 75) return { kind: "weak", topic: weak.name, acc: weak.acc, href: `/app/practice/new?category=${weak.id}` };
  const untouched = topics.find((t) => t.answered === 0);
  if (untouched) return { kind: "untouched", topic: untouched.name, href: `/app/practice/new?category=${untouched.id}` };
  if (opts.isPremium && (opts.readinessScore ?? 0) >= 60 && (opts.daysSinceLastExam === null || opts.daysSinceLastExam >= 2)) {
    return { kind: "exam", href: "/app/exam" };
  }
  if (weak) return { kind: "weak", topic: weak.name, acc: weak.acc, href: `/app/practice/new?category=${weak.id}` };
  return { kind: "start", href: "/app/learn" };
}
