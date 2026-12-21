import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { AppPageHeader } from "@/components/app/page-header";
import { LockedPanel } from "@/components/app/locked";
import { ActivityChart, ExamTrend } from "@/components/progress/charts";
import { EmptyState, Meter, Panel } from "@/components/ui/misc";
import { LineChart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getAccess, getUser } from "@/lib/data/session";
import { getCategoryOverview } from "@/lib/data/student";
import { computeStreak } from "@/lib/readiness";
import { pickLocale, pct } from "@/lib/utils";

export const metadata = { title: "Progress" };

export default async function ProgressPage({ params }: PageProps<"/[locale]/app/progress">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app.progress");
  const td = await getTranslations("app.dashboard");
  const fmt = await getFormatter();
  const supabase = await createClient();
  const user = await getUser();
  const [access, cats, { data: days }, { data: exams }, { count: sessionCount }] = await Promise.all([
    getAccess(), getCategoryOverview(),
    supabase.from("daily_activity").select("day,answered,correct").eq("user_id", user!.id).order("day", { ascending: false }).limit(400),
    supabase.from("exam_sessions").select("submitted_at,score_percent,config_snapshot").eq("user_id", user!.id).neq("status", "in_progress").order("submitted_at", { ascending: true }).limit(30),
    supabase.from("practice_sessions").select("id", { count: "exact", head: true }).eq("user_id", user!.id).gt("answered_count", 0),
  ]);
  const premium = !!access?.is_premium;
  const totalAnswered = cats.reduce((a, c) => a + c.answered, 0);
  const totalCorrect = cats.reduce((a, c) => a + c.correct, 0);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Skopje" }).format(new Date());
  const map = new Map((days ?? []).map((d) => [d.day, d]));
  const series = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - (29 - i));
    const key = d.toISOString().slice(0, 10);
    const row = map.get(key);
    return { day: fmt.dateTime(d, { day: "numeric", month: "short", timeZone: "UTC" }), correct: row?.correct ?? 0, wrong: (row?.answered ?? 0) - (row?.correct ?? 0) };
  });
  const streak = computeStreak((days ?? []).filter((d) => d.answered > 0).map((d) => d.day), today);
  const pass = (exams ?? []).at(-1) ? Number((exams!.at(-1)!.config_snapshot as { pass_percent: number }).pass_percent) : null;

  const summary = [
    [td("answered"), fmt.number(totalAnswered)],
    [td("accuracy"), totalAnswered ? `${pct(totalCorrect, totalAnswered)}%` : "—"],
    [td("streak"), td("streakDays", { count: streak.current })],
    [t("bestStreak"), t("days", { count: streak.best })],
  ];

  return (
    <>
      <AppPageHeader title={t("title")} lead={t("lead")} />
      {totalAnswered === 0 ? <EmptyState icon={<LineChart />} title={t("noData")} /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-4">
            {summary.map(([k, v]) => <div key={k} className="bg-surface p-5"><p className="font-mono text-2xl font-semibold tabular">{v}</p><p className="mt-0.5 text-sm text-muted">{k}</p></div>)}
          </div>
          <Panel className="p-6">
            <h2 className="mb-4 font-semibold">{t("activity")}</h2>
            <ActivityChart data={series} labels={{ correct: t("correct"), wrong: t("wrong") }} />
          </Panel>
          {premium ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel className="p-6">
                <h2 className="font-semibold">{t("byTopic")}</h2>
                <ul className="mt-5 space-y-4">
                  {cats.filter((c) => c.published_count > 0).map((c) => {
                    const a = pct(c.correct, c.answered);
                    return (
                      <li key={c.category_id}>
                        <div className="flex justify-between gap-3 text-sm"><span className="font-medium">{pickLocale(c.name, locale)}</span><span className="shrink-0 font-mono tabular text-muted">{c.answered ? `${a}% · ${c.answered}` : "—"}</span></div>
                        <Meter className="mt-2" value={c.answered ? a : 0} tone={a >= 85 ? "go" : a >= 60 ? "signal" : "stop"} label={pickLocale(c.name, locale)} />
                      </li>
                    );
                  })}
                </ul>
              </Panel>
              <Panel className="p-6">
                <div className="flex items-baseline justify-between"><h2 className="font-semibold">{t("exams")}</h2><span className="text-sm text-muted">{t("totalSessions", { count: sessionCount ?? 0 })}</span></div>
                {(exams ?? []).length ? (
                  <div className="mt-4"><ExamTrend pass={pass} data={(exams ?? []).map((e, i) => ({ n: `#${i + 1}`, percent: Number(e.score_percent) }))} /></div>
                ) : <p className="mt-4 text-sm text-ink-2">{(await getTranslations("app.exam"))("historyEmpty")}</p>}
              </Panel>
            </div>
          ) : <LockedPanel title={t("lockedDetail")} />}
        </div>
      )}
    </>
  );
}
