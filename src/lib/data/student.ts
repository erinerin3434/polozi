import "server-only";
import { createClient } from "@/lib/supabase/server";
import { computeReadiness, computeStreak } from "@/lib/readiness";
import { recommend } from "@/lib/recommend";
import { pickLocale } from "@/lib/utils";
import type { CategoryOverview } from "./types";
import { getAccess, getProfile } from "./session";

export async function getCategoryOverview() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_category_overview");
  return (data ?? []) as CategoryOverview[];
}

function skopjeToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Skopje" }).format(new Date());
}

export async function getDashboardData(locale: string) {
  const supabase = await createClient();
  const [profile, access, cats] = await Promise.all([getProfile(), getAccess(), getCategoryOverview()]);
  const uid = profile!.id;
  const [recentRes, daysRes, mistakesRes, examsRes, sessionsRes, annRes] = await Promise.all([
    supabase.from("practice_answers").select("is_correct").eq("user_id", uid).order("answered_at", { ascending: false }).limit(100),
    supabase.from("daily_activity").select("day,answered,correct").eq("user_id", uid).order("day", { ascending: false }).limit(400),
    supabase.from("mistakes").select("question_id", { count: "exact", head: true }).eq("user_id", uid).is("resolved_at", null),
    supabase.from("exam_sessions").select("id,submitted_at,score_percent,passed,score_points,max_points,status")
      .eq("user_id", uid).neq("status", "in_progress").order("submitted_at", { ascending: false }).limit(5),
    supabase.from("practice_sessions").select("id,mode,category_id,last_activity_at,answered_count,correct_count")
      .eq("user_id", uid).gt("answered_count", 0).order("last_activity_at", { ascending: false }).limit(5),
    supabase.from("announcements").select("id,title,body,audience").eq("is_published", true).lte("starts_at", new Date().toISOString())
      .or(`ends_at.is.null,ends_at.gt.${new Date().toISOString()}`).order("starts_at", { ascending: false }).limit(3),
  ]);

  const topics = cats.filter((c) => c.published_count > 0).map((c) => ({
    id: c.category_id, slug: c.slug, name: pickLocale(c.name, locale), published: c.published_count, answered: c.answered, correct: c.correct,
  }));
  const totalAnswered = cats.reduce((a, c) => a + c.answered, 0);
  const totalCorrect = cats.reduce((a, c) => a + c.correct, 0);
  const days = daysRes.data ?? [];
  const today = skopjeToday();
  const todayRow = days.find((d) => d.day === today);
  const streak = computeStreak(days.filter((d) => d.answered > 0).map((d) => d.day), today);
  const exams = examsRes.data ?? [];
  const readiness = computeReadiness({
    totalAnswered,
    recentAnswers: (recentRes.data ?? []).map((r) => r.is_correct),
    topicAnswered: topics.map((t) => t.answered),
    recentExamPercents: exams.map((e) => Number(e.score_percent ?? 0)),
  });
  const lastExam = exams[0]?.submitted_at ? new Date(exams[0].submitted_at) : null;
  const rec = recommend({
    topics, openMistakes: mistakesRes.count ?? 0, isPremium: !!access?.is_premium,
    readinessScore: readiness.available ? readiness.score : null,
    daysSinceLastExam: lastExam ? (Date.now() - lastExam.getTime()) / 864e5 : null,
  });
  const weak = topics.filter((t) => t.answered >= 5)
    .map((t) => ({ ...t, acc: Math.round((t.correct / t.answered) * 100) }))
    .sort((a, b) => a.acc - b.acc).slice(0, 3);
  const catName = new Map(topics.map((t) => [t.id, t.name]));
  const audienceOk = (a: string) => a === "all" || (a === "premium" ? !!access?.is_premium : !access?.is_premium);

  type Activity = { kind: "practice" | "exam"; id: string; at: string; label: { mode: string; topic?: string }; correct?: number; total?: number; percent?: number; passed?: boolean | null };
  const activity: Activity[] = [
    ...(sessionsRes.data ?? []).map((s) => ({
      kind: "practice" as const, id: s.id, at: s.last_activity_at,
      label: { mode: s.mode, topic: s.category_id ? catName.get(s.category_id) : undefined }, correct: s.correct_count, total: s.answered_count,
    })),
    ...exams.map((e) => ({ kind: "exam" as const, id: e.id, at: e.submitted_at!, label: { mode: "exam" }, percent: Number(e.score_percent), passed: e.passed })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);

  return {
    profile: profile!, access, totalAnswered, accuracy: totalAnswered ? Math.round((totalCorrect / totalAnswered) * 100) : null,
    todayAnswered: todayRow?.answered ?? 0, streak, openMistakes: mistakesRes.count ?? 0, readiness, rec, weak, activity,
    announcements: (annRes.data ?? []).filter((a) => audienceOk(a.audience)),
  };
}
